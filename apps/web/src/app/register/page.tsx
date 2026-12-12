'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { FormEvent, useEffect, useState } from 'react';
import {
  dihnApi,
  getStoredAuthToken,
  setStoredAuthToken,
} from '../../lib/api-client';

export default function RegisterPage() {
  const router = useRouter();
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (getStoredAuthToken()) {
      router.replace('/');
    }
  }, [router]);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!name.trim() || !email.trim() || password.length < 8) return;
    setSubmitting(true);
    setErrorMsg(null);
    try {
      const res = await dihnApi.register({
        name: name.trim(),
        email: email.trim(),
        password,
      });
      setStoredAuthToken(res.accessToken);
      router.replace('/');
    } catch (err) {
      setErrorMsg(
        err instanceof Error ? err.message : 'تعذر إنشاء الحساب حالياً.',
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
            أنشئ مساحتك الخاصة لترتيب أفكارك ومهامك بدون إرهاق.
          </p>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="space-y-1.5">
            <label className="block text-xs text-[var(--text-secondary)]">الاسم</label>
            <input
              autoFocus
              type="text"
              required
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="مثال: محمد"
              className="w-full surface-input rounded-xl px-3.5 py-2.5 text-sm outline-none"
            />
          </div>

          <div className="space-y-1.5">
            <label className="block text-xs text-[var(--text-secondary)]">البريد الإلكتروني</label>
            <input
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
            <label className="block text-xs text-[var(--text-secondary)]">
              كلمة المرور (٨ أحرف على الأقل)
            </label>
            <input
              type="password"
              required
              minLength={8}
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
            disabled={
              submitting || !name.trim() || !email.trim() || password.length < 8
            }
            className="w-full py-2.5 rounded-xl cta-primary disabled:opacity-50 text-sm font-bold smooth-t"
          >
            {submitting ? 'جاري إنشاء المساحة...' : 'إنشاء حساب'}
          </button>
        </form>

        <div className="pt-3 border-t border-[var(--border-subtle)] text-center text-xs text-[var(--text-muted)]">
          لديك حساب بالفعل؟{' '}
          <Link href="/login" className="hover:underline font-semibold" style={{ color: 'var(--accent-text)' }}>
            سجّل الدخول
          </Link>
        </div>
      </div>
    </main>
  );
}
