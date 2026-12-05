import {
  extractTitleFromHtml,
  fetchSafePageTitle,
  isSafePublicHost,
  isSafePublicIp,
  normalizeHttpUrl,
} from './url-meta.util';

describe('url-meta.util', () => {
  it('validates http and https URLs only', () => {
    expect(normalizeHttpUrl('https://example.com/path?a=1')).toBe(
      'https://example.com/path?a=1',
    );
    expect(normalizeHttpUrl('http://example.com')).toBe('http://example.com/');
    expect(normalizeHttpUrl('javascript:alert(1)')).toBeNull();
    expect(normalizeHttpUrl('file:///etc/passwd')).toBeNull();
    expect(normalizeHttpUrl('not a url')).toBeNull();
  });

  it('blocks localhost, private, loopback, and metadata IPs/hosts', () => {
    expect(isSafePublicHost('localhost')).toBe(false);
    expect(isSafePublicHost('api.localhost')).toBe(false);
    expect(isSafePublicHost('printer.local')).toBe(false);
    expect(isSafePublicHost('127.0.0.1')).toBe(false);
    expect(isSafePublicHost('169.254.169.254')).toBe(false);
    expect(isSafePublicHost('10.0.0.5')).toBe(false);
    expect(isSafePublicHost('172.16.4.2')).toBe(false);
    expect(isSafePublicHost('192.168.1.1')).toBe(false);
    expect(isSafePublicIp('::1')).toBe(false);
    expect(isSafePublicIp('fe80::1')).toBe(false);
    expect(isSafePublicIp('fc00::1')).toBe(false);
    expect(isSafePublicIp('8.8.8.8')).toBe(true);
    expect(isSafePublicHost('developer.mozilla.org')).toBe(true);
  });

  it('extracts og:title or fallback <title> from HTML', () => {
    expect(
      extractTitleFromHtml(
        '<html><head><meta property="og:title" content="Deep Focus &amp; ADHD" /><title>Ignored</title></head></html>',
      ),
    ).toBe('Deep Focus & ADHD');

    expect(
      extractTitleFromHtml(
        '<html><head><title>  MDN   Web Docs &#39;Guide&#39; </title></head></html>',
      ),
    ).toBe("MDN Web Docs 'Guide'");

    expect(extractTitleFromHtml('<html><body>No title</body></html>')).toBeNull();
  });

  it('falls back cleanly to hostname when host is private or fetch fails', async () => {
    const spyFetch = jest.fn();
    await expect(
      fetchSafePageTitle('http://127.0.0.1:8080/secret', spyFetch as unknown as typeof fetch),
    ).resolves.toBe('127.0.0.1');
    expect(spyFetch).not.toHaveBeenCalled();

    const failingFetch = jest.fn().mockRejectedValue(new Error('network down'));
    await expect(
      fetchSafePageTitle('https://1.1.1.1/article', failingFetch as unknown as typeof fetch),
    ).resolves.toBe('1.1.1.1');

    const okFetch = jest.fn().mockResolvedValue(
      new Response('<html><head><title>Direct IP Title</title></head></html>', {
        status: 200,
        headers: { 'content-type': 'text/html; charset=utf-8' },
      }),
    );
    await expect(
      fetchSafePageTitle('https://1.1.1.1/article', okFetch as unknown as typeof fetch),
    ).resolves.toBe('Direct IP Title');
  });
});
