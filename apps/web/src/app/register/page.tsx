'use client';

import { AlertCircle, Eye, EyeOff } from 'lucide-react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { FormEvent, useEffect, useState } from 'react';
import { DihnLogo } from '../../components/dihn-logo';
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
  const [showPassword, setShowPassword] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (getStoredAuthToken()) {
      router.replace('/app');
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
      router.replace('/app');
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
          <h1 className="flex justify-center">
            <Link href="/" aria-label="العودة لصفحة ذِهن الرئيسية" className="rounded-xl">
              <DihnLogo variant="lockup" size="lg" />
            </Link>
          </h1>
          <p className="text-xs text-[var(--text-muted)] leading-relaxed">
            أنشئ مساحتك الخاصة لترتيب أفكارك ومهامك بدون إرهاق.
          </p>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="space-y-1.5">
            <label htmlFor="register-name" className="block text-xs text-[var(--text-secondary)]">الاسم</label>
            <input
              id="register-name"
              autoFocus
              type="text"
              required
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="مثال: محمد"
              className="w-full surface-input rounded-xl px-3.5 py-2.5 text-sm"
            />
          </div>

          <div className="space-y-1.5">
            <label htmlFor="register-email" className="block text-xs text-[var(--text-secondary)]">البريد الإلكتروني</label>
            <input
              id="register-email"
              type="email"
              required
              dir="ltr"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="name@example.com"
              className="w-full surface-input rounded-xl px-3.5 py-2.5 text-sm"
            />
          </div>

          <div className="space-y-1.5">
            <label htmlFor="register-password" className="block text-xs text-[var(--text-secondary)]">
              كلمة المرور (٨ أحرف على الأقل)
            </label>
            <div className="relative">
              <input
                id="register-password"
                type={showPassword ? 'text' : 'password'}
                required
                minLength={8}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="••••••••"
                className="w-full surface-input rounded-xl ps-3.5 pe-11 py-2.5 text-sm"
              />
              <button
                type="button"
                onClick={() => setShowPassword((v) => !v)}
                aria-label={showPassword ? 'إخفاء كلمة المرور' : 'إظهار كلمة المرور'}
                className="absolute end-1.5 top-1/2 -translate-y-1/2 min-h-[34px] min-w-[34px] flex items-center justify-center rounded-lg text-[var(--text-muted)] hover:text-[var(--text-primary)] smooth-t"
              >
                {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
              </button>
            </div>
            {password.length > 0 && password.length < 8 ? (
              <p className="text-xs" style={{ color: 'var(--amber-text)' }}>
                كلمة المرور تحتاج ٨ أحرف على الأقل ({password.length}/٨)
              </p>
            ) : null}
          </div>

          {errorMsg ? (
            <div
              role="alert"
              className="rounded-xl px-3 py-2 text-xs surface-danger flex items-center gap-2"
            >
              <AlertCircle className="w-4 h-4 shrink-0" />
              <span>{errorMsg}</span>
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
