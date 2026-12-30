'use client';

import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { DihnLogo } from '../../components/dihn-logo';
import { Suspense, useEffect, useState } from 'react';
import {
  ApiError,
  clearStoredAuthToken,
  dihnApi,
  getStoredAuthToken,
} from '../../lib/api-client';

const PENDING_SHARE_KEY = 'dihn_pending_share';

interface SharePayload {
  title?: string;
  url?: string;
}

function extractSharePayload(
  rawTitle: string | null,
  rawText: string | null,
  rawUrl: string | null,
): SharePayload {
  const title = rawTitle?.trim() ?? '';
  const text = rawText?.trim() ?? '';
  let url = rawUrl?.trim() ?? '';

  let remainingText = text;
  if (!url && text) {
    const match = text.match(/https?:\/\/[^\s]+/i);
    if (match) {
      url = match[0];
      remainingText = text.replace(match[0], '').trim();
    }
  }

  return {
    ...(title || remainingText ? { title: title || remainingText } : {}),
    ...(url ? { url } : {}),
  };
}

function ShareTargetHandler() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const [status, setStatus] = useState<'saving' | 'done' | 'empty' | 'error'>(
    'saving',
  );
  const [savedTitle, setSavedTitle] = useState<string>('');
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  useEffect(() => {
    let payload = extractSharePayload(
      searchParams.get('title'),
      searchParams.get('text'),
      searchParams.get('url'),
    );

    if (!payload.title && !payload.url && typeof window !== 'undefined') {
      try {
        const stored = window.sessionStorage.getItem(PENDING_SHARE_KEY);
        if (stored) {
          payload = JSON.parse(stored) as SharePayload;
        }
      } catch {
        // ignore parse errors
      }
    }

    if (!payload.title && !payload.url) {
      setStatus('empty');
      return;
    }

    if (!getStoredAuthToken()) {
      try {
        window.sessionStorage.setItem(PENDING_SHARE_KEY, JSON.stringify(payload));
      } catch {
        // ignore storage errors
      }
      router.replace('/login?next=/share');
      return;
    }

    let cancelled = false;
    void (async () => {
      try {
        const created = await dihnApi.parkCapture(payload.title, payload.url);
        try {
          window.sessionStorage.removeItem(PENDING_SHARE_KEY);
        } catch {
          // ignore
        }
        if (cancelled) return;
        setSavedTitle(created.title);
        setStatus('done');
        setTimeout(() => {
          router.replace('/app');
        }, 900);
      } catch (err) {
        if (err instanceof ApiError && err.status === 401) {
          clearStoredAuthToken();
          try {
            window.sessionStorage.setItem(
              PENDING_SHARE_KEY,
              JSON.stringify(payload),
            );
          } catch {
            // ignore
          }
          router.replace('/login?next=/share');
          return;
        }
        if (cancelled) return;
        setErrorMsg(
          err instanceof Error ? err.message : 'تعذر حفظ الرابط في خزنة الذاكرة.',
        );
        setStatus('error');
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [router, searchParams]);

  return (
    <main className="min-h-screen flex items-center justify-center px-4 py-10">
      <div className="w-full max-w-md rounded-3xl surface-panel p-6 sm:p-8 text-center space-y-4 shadow-2xl">
        <h1 className="flex justify-center">
          <DihnLogo variant="lockup" size="md" />
        </h1>

        {status === 'saving' ? (
          <p className="text-sm text-[var(--text-secondary)]">
            جاري ركن الفكرة بهدوء في خزنة الذاكرة...
          </p>
        ) : null}

        {status === 'done' ? (
          <div className="space-y-3">
            <p className="text-sm font-semibold" style={{ color: 'var(--win-text)' }}>
              تم الحفظ في خزنة الذاكرة بأمان
            </p>
            {savedTitle ? (
              <p className="text-xs text-[var(--text-secondary)] truncate">{savedTitle}</p>
            ) : null}
            <Link
              href="/app"
              className="inline-block px-4 py-2 rounded-xl cta-primary text-xs font-bold"
            >
              العودة لمساحة العمل
            </Link>
          </div>
        ) : null}

        {status === 'empty' ? (
          <div className="space-y-3">
            <p className="text-xs text-[var(--text-muted)]">
              لم يُمرَّر أي نص أو رابط للحفظ.
            </p>
            <Link
              href="/app"
              className="inline-block px-4 py-2 rounded-xl surface-card text-[var(--text-primary)] text-xs font-semibold"
            >
              فتح ذِهن
            </Link>
          </div>
        ) : null}

        {status === 'error' ? (
          <div className="space-y-3">
            <p role="alert" className="text-xs" style={{ color: 'var(--danger-text)' }}>{errorMsg}</p>
            <Link
              href="/app"
              className="inline-block px-4 py-2 rounded-xl surface-card text-[var(--text-primary)] text-xs font-semibold"
            >
              العودة للرئيسية
            </Link>
          </div>
        ) : null}
      </div>
    </main>
  );
}

export default function SharePage() {
  return (
    <Suspense fallback={<main className="min-h-screen" />}>
      <ShareTargetHandler />
    </Suspense>
  );
}
