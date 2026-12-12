'use client';

import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { FormEvent, Suspense, useEffect, useState } from 'react';
import {
  dihnApi,
  getStoredAuthToken,
  setStoredAuthToken,
} from '../../lib/api-client';

function getSafeNextPath(rawNext: string | null): string {
  if (!rawNext) return '/';
  if (rawNext.startsWith('/') && !rawNext.startsWith('//')) {
    return rawNext;
  }
  return '/';
}

function LoginForm() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const nextPath = getSafeNextPath(searchParams.get('next'));
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (getStoredAuthToken()) {
      router.replace(nextPath);
    }
  }, [router, nextPath]);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!email.trim() || !password) return;
    setSubmitting(true);
    setErrorMsg(null);
    try {
      const res = await dihnApi.login({
        email: email.trim(),
        password,
      });
      setStoredAuthToken(res.accessToken);
      router.replace(nextPath);
    } catch (err) {
      setErrorMsg(
        err instanceof Error ? err.message : 'تعذر تسجيل الدخول حالياً.',
      );
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <main className="min-h-screen flex items-center justify-center px-4 py-10">
      <div className="w-full max-w-md rounded-3xl surface-panel p-6 sm:p-8 space-y-6 shadow-2xl">
        <div className="text-center space-y-2">
          <h1 className="font-ruqaa text-4xl font-bold text-[var(--text-primary)]">ذِهن</h1>
          <p className="text-xs text-[var(--text-muted)] leading-relaxed">
            مساحتك الهادئة للتركيز — سجّل الدخول للمتابعة من حيث توقفت.
          </p>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="space-y-1.5">
            <label className="block text-xs text-[var(--text-secondary)]">البريد الإلكتروني</label>
            <input
              autoFocus
              type="email"
              required
              dir="ltr"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="name@example.com"
              className="w-full surface-input rounded-xl px-3.5 py-2.5 text-sm outline-none"
            />
          </div>

          <div className="space-y-1.5">
            <label className="block text-xs text-[var(--text-secondary)]">كلمة المرور</label>
            <input
              type="password"
              required
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="••••••••"
              className="w-full surface-input rounded-xl px-3.5 py-2.5 text-sm outline-none"
            />
          </div>

          {errorMsg ? (
            <div
              className="rounded-xl border px-3 py-2 text-xs"
              style={{
                background: 'var(--accent-soft)',
                borderColor: 'var(--accent-border)',
                color: 'var(--accent-text)',
              }}
            >
              {errorMsg}
            </div>
          ) : null}

          <button
            type="submit"
            disabled={submitting || !email.trim() || !password}
            className="w-full py-2.5 rounded-xl cta-primary disabled:opacity-50 text-sm font-bold smooth-t"
          >
            {submitting ? 'جاري الدخول...' : 'دخول'}
          </button>
        </form>

        <div className="pt-3 border-t border-[var(--border-subtle)] text-center text-xs text-[var(--text-muted)]">
          ليس لديك حساب بعد؟{' '}
          <Link href="/register" className="hover:underline font-semibold" style={{ color: 'var(--accent-text)' }}>
            أنشئ حساباً جديداً
          </Link>
        </div>
      </div>
    </main>
  );
}

export default function LoginPage() {
  return (
    <Suspense fallback={<main className="min-h-screen" />}>
      <LoginForm />
    </Suspense>
  );
}
