import * as dns from 'node:dns';
import * as net from 'node:net';

const FETCH_TIMEOUT_MS = 3000;
const MAX_HTML_BYTES = 65_536;
const MAX_TITLE_LENGTH = 200;

export function normalizeHttpUrl(raw: string): string | null {
  const trimmed = raw.trim();
  if (!trimmed) return null;
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
      return null;
    }
    return parsed.toString();
  } catch {
    return null;
  }
}

export function isSafePublicIp(ip: string): boolean {
  const cleaned = ip.trim().toLowerCase();
  if (!cleaned) return false;

  if (cleaned.startsWith('::ffff:')) {
    const mappedV4 = cleaned.slice('::ffff:'.length);
    if (net.isIPv4(mappedV4)) {
      return isSafePublicIp(mappedV4);
    }
  }

  if (net.isIPv4(cleaned)) {
    const octets = cleaned.split('.').map(Number);
    if (octets.length !== 4 || octets.some((n) => Number.isNaN(n))) {
      return false;
    }
    const [a, b] = octets;
    if (a === 0 || a === 10 || a === 127) return false;
    if (a === 169 && b === 254) return false;
    if (a === 172 && b >= 16 && b <= 31) return false;
    if (a === 192 && b === 168) return false;
    if (a === 100 && b >= 64 && b <= 127) return false;
    if (a >= 224) return false;
    return true;
  }

  if (net.isIPv6(cleaned)) {
    if (cleaned === '::' || cleaned === '::1') return false;
    if (cleaned.startsWith('fc') || cleaned.startsWith('fd')) return false;
    if (cleaned.startsWith('fe80')) return false;
    if (cleaned.startsWith('ff')) return false;
    return true;
  }

  return false;
}

export function isSafePublicHost(hostname: string): boolean {
  const host = hostname.trim().toLowerCase().replace(/^\[|\]$/g, '');
  if (!host) return false;
  if (
    host === 'localhost' ||
    host.endsWith('.localhost') ||
    host.endsWith('.local') ||
    host.endsWith('.internal')
  ) {
    return false;
  }
  if (net.isIP(host) !== 0) {
    return isSafePublicIp(host);
  }
  return true;
}

function decodeHtmlEntities(text: string): string {
  return text
    .replace(/&amp;/gi, '&')
    .replace(/&quot;/gi, '"')
    .replace(/&#39;|&apos;/gi, "'")
    .replace(/&lt;/gi, '<')
    .replace(/&gt;/gi, '>')
    .replace(/&nbsp;/gi, ' ')
    .replace(/&#(\d+);/g, (_, code) => {
      const n = Number(code);
      return Number.isFinite(n) ? String.fromCodePoint(n) : '';
    });
}

export function extractTitleFromHtml(html: string): string | null {
  const ogMatch =
    html.match(
      /<meta[^>]+property=["']og:title["'][^>]+content=["']([^"']+)["'][^>]*>/i,
    ) ??
    html.match(
      /<meta[^>]+content=["']([^"']+)["'][^>]+property=["']og:title["'][^>]*>/i,
    );
  const titleMatch = html.match(/<title[^>]*>([\s\S]*?)<\/title>/i);
  const raw = ogMatch?.[1] ?? titleMatch?.[1] ?? null;
  if (!raw) return null;

  const cleaned = decodeHtmlEntities(raw).replace(/\s+/g, ' ').trim();
  if (!cleaned) return null;
  return cleaned.slice(0, MAX_TITLE_LENGTH);
}

function fallbackHostTitle(parsed: URL): string {
  return parsed.hostname.replace(/^www\./i, '') || parsed.toString().slice(0, MAX_TITLE_LENGTH);
}

async function readUpToBytes(
  response: Response,
  limitBytes: number,
): Promise<string> {
  if (!response.body) {
    return (await response.text()).slice(0, limitBytes);
  }
  const reader = response.body.getReader();
  const chunks: Uint8Array[] = [];
  let total = 0;

  try {
    while (total < limitBytes) {
      const { done, value } = await reader.read();
      if (done || !value) break;
      const remaining = limitBytes - total;
      chunks.push(value.byteLength > remaining ? value.subarray(0, remaining) : value);
      total += Math.min(value.byteLength, remaining);
    }
  } finally {
    await reader.cancel().catch(() => undefined);
  }

  return Buffer.concat(chunks.map((c) => Buffer.from(c))).toString('utf8');
}

export async function fetchSafePageTitle(
  rawUrl: string,
  fetchFn: typeof fetch = fetch,
): Promise<string> {
  const normalized = normalizeHttpUrl(rawUrl);
  if (!normalized) {
    return rawUrl.trim().slice(0, MAX_TITLE_LENGTH);
  }

  const parsed = new URL(normalized);
  const fallback = fallbackHostTitle(parsed);

  if (!isSafePublicHost(parsed.hostname)) {
    return fallback;
  }

  try {
    const cleanHost = parsed.hostname.replace(/^\[|\]$/g, '');
    if (net.isIP(cleanHost) === 0) {
      const records = await dns.promises.lookup(cleanHost, { all: true });
      if (!records.length || records.some((r) => !isSafePublicIp(r.address))) {
        return fallback;
      }
    }

    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), FETCH_TIMEOUT_MS);

    try {
      const res = await fetchFn(parsed.toString(), {
        method: 'GET',
        redirect: 'manual',
        signal: controller.signal,
        headers: {
          'user-agent': 'DihnBot/1.0 (+https://dihn.app)',
          accept: 'text/html,application/xhtml+xml;q=0.9,*/*;q=0.1',
        },
      });

      if (!res.ok) {
        return fallback;
      }

      const contentType = res.headers.get('content-type') ?? '';
      if (contentType && !contentType.toLowerCase().includes('text/html')) {
        return fallback;
      }

      const html = await readUpToBytes(res, MAX_HTML_BYTES);
      return extractTitleFromHtml(html) ?? fallback;
    } finally {
      clearTimeout(timer);
    }
  } catch {
    return fallback;
  }
}
