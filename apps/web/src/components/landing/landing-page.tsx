'use client';

import { SensoryTheme } from '@adhd-sec-brain/shared';
import { ArrowLeft, ChevronDown, Lock, ShieldCheck } from 'lucide-react';
import Link from 'next/link';
import { useEffect, useState } from 'react';
import { getStoredAuthToken } from '../../lib/api-client';
import { applyThemeToDocument, getCachedTheme } from '../../lib/theme-engine';
import { DihnLogo } from '../dihn-logo';
import { HeroInteractivePreview } from './hero-interactive-preview';
import { CALM_LOOP_STEPS, FAQ_ITEMS } from './landing-data';
import { LandingHeader } from './landing-header';
import { RhythmBand } from './rhythm-band';

function StepVisual({ stepId }: { stepId: string }) {
  switch (stepId) {
    case 'dump':
      return (
        <div className="surface-panel rounded-2xl p-5 space-y-3 text-xs">
          <div className="flex items-center justify-between text-[var(--text-muted)]">
            <span>مدخل عشوائي</span>
            <span style={{ color: 'var(--win-text)' }}>← فرز هادئ</span>
          </div>
          <p className="rounded-xl bg-[var(--bg-card)] px-3.5 py-2.5 text-sm leading-relaxed text-[var(--text-secondary)]">
            «لازم أبعت التقرير، وفكرة مشروع جانبي، ورابط مقال»
          </p>
          <div className="flex flex-wrap gap-2 pt-1">
            <span
              className="rounded-lg border border-[var(--accent-border)] px-2.5 py-1.5 font-semibold text-[var(--text-primary)]"
              style={{ backgroundColor: 'var(--accent-soft)' }}
            >
              مهمة الآن: التقرير
            </span>
            <span
              className="rounded-lg px-2.5 py-1.5 font-medium text-[var(--text-secondary)]"
              style={{ backgroundColor: 'var(--bg-pill)' }}
            >
              خزنة الذاكرة: فكرتان
            </span>
          </div>
        </div>
      );
    case 'start':
      return (
        <div className="surface-panel rounded-2xl p-5 space-y-3">
          <div className="flex items-center justify-between text-xs text-[var(--text-muted)]">
            <span>سقف التركيز اليومي</span>
            <span className="font-bold text-[var(--text-primary)]">١ + ٢ فقط</span>
          </div>
          <div className="grid grid-cols-3 gap-2">
            <div
              className="rounded-xl border border-[var(--accent-border)] p-3 text-center"
              style={{ backgroundColor: 'var(--accent-soft)' }}
            >
              <span className="block text-sm font-bold text-[var(--text-primary)]">الآن</span>
              <span className="mt-0.5 block text-xs text-[var(--text-secondary)]">٢ د بداية</span>
            </div>
            <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-card)] p-3 text-center">
              <span className="block text-sm font-semibold text-[var(--text-secondary)]">٢</span>
              <span className="mt-0.5 block text-xs text-[var(--text-muted)]">التالي</span>
            </div>
            <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-card)] p-3 text-center">
              <span className="block text-sm font-semibold text-[var(--text-secondary)]">٣</span>
              <span className="mt-0.5 block text-xs text-[var(--text-muted)]">التالي</span>
            </div>
          </div>
        </div>
      );
    case 'protect':
      return (
        <div className="surface-panel rounded-2xl p-5 space-y-3 text-xs">
          <div className="flex items-center justify-between text-[var(--text-muted)]">
            <span>نقطة حفظ</span>
            <span style={{ color: 'var(--amber-text)' }}>آخر ١٠٪</span>
          </div>
          <p className="text-sm leading-relaxed text-[var(--text-secondary)]">
            «توقفت عند الفقرة الثانية — الخطوة القادمة عند العودة: إضافة المثال الأخير فقط.»
          </p>
          <div className="flex flex-wrap gap-2">
            {['مراجعة الأخطاء', 'تصدير الملف', 'إرسال المسودة'].map((label) => (
              <span
                key={label}
                className="inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 font-medium text-[var(--text-secondary)]"
                style={{ backgroundColor: 'var(--bg-pill)' }}
              >
                <span
                  aria-hidden="true"
                  className="h-3 w-3 rounded border border-[var(--border-strong)]"
                />
                {label}
              </span>
            ))}
          </div>
        </div>
      );
    case 'return':
    default:
      return (
        <div className="surface-panel rounded-2xl p-5 space-y-3 text-xs">
          <div className="flex items-center justify-between text-[var(--text-muted)]">
            <span>بداية اليوم المنطقي: ٤:٠٠ فجراً</span>
            <span style={{ color: 'var(--win-text)' }}>٠ سلاسل</span>
          </div>
          <div className="flex flex-wrap gap-2">
            <span
              className="rounded-lg border border-[var(--win-border)] px-3 py-1.5 font-semibold text-[var(--text-primary)]"
              style={{ backgroundColor: 'var(--win-soft)' }}
            >
              أبقِها لليوم
            </span>
            <span
              className="rounded-lg px-3 py-1.5 font-medium text-[var(--text-secondary)]"
              style={{ backgroundColor: 'var(--bg-pill)' }}
            >
              انقلها لاحقاً
            </span>
            <span
              className="rounded-lg px-3 py-1.5 font-medium text-[var(--text-secondary)]"
              style={{ backgroundColor: 'var(--bg-pill)' }}
            >
              احفظها في الخزنة
            </span>
            <span
              className="rounded-lg px-3 py-1.5 font-medium text-[var(--text-muted)]"
              style={{ backgroundColor: 'var(--bg-pill)' }}
            >
              اتركها
            </span>
          </div>
        </div>
      );
  }
}

export function LandingPage() {
  const [activeTheme, setActiveTheme] = useState<SensoryTheme>(SensoryTheme.OBSIDIAN);
  const [hasToken, setHasToken] = useState(false);

  useEffect(() => {
    const cached = getCachedTheme();
    const initial = cached ?? SensoryTheme.OBSIDIAN;
    setActiveTheme(initial);
    applyThemeToDocument(initial);
    setHasToken(Boolean(getStoredAuthToken()));
  }, []);

  const primaryHref = hasToken ? '/app' : '/register';
  const primaryLabel = hasToken ? 'افتح مساحتك' : 'ابدأ مساحتك مجاناً';

  return (
    <div className="min-h-screen flex flex-col">
      <LandingHeader activeTheme={activeTheme} onThemeChange={setActiveTheme} />

      <main className="flex-1">
        {/* Beat 1: Hero */}
        <section
          aria-labelledby="hero-heading"
          className="mx-auto max-w-6xl px-4 pb-20 pt-10 sm:px-6 sm:pb-28 sm:pt-16 lg:pt-20"
        >
          <div className="grid items-center gap-12 lg:grid-cols-12 lg:gap-14">
            <div className="lg:col-span-6 space-y-6">
              <div className="inline-flex items-center gap-2 text-xs font-semibold text-[var(--text-muted)]">
                <span
                  aria-hidden="true"
                  className="h-1.5 w-1.5 rounded-full"
                  style={{ backgroundColor: 'var(--accent)' }}
                />
                <span>مساعد تنفيذي خارجي · عربي أولاً</span>
              </div>

              <h1
                id="hero-heading"
                className="text-3xl font-bold leading-[1.28] text-[var(--text-primary)] sm:text-4xl lg:text-[2.75rem]"
              >
                حين تزدحم الأفكار ويصعب البدء،
                <span className="mt-3 block font-ruqaa text-[1.16em] font-normal leading-[1.35]" style={{ color: 'var(--accent-text)' }}>
                  خطوة واحدة هادئة تكفي
                </span>
              </h1>

              <p className="max-w-xl text-base leading-[1.85] text-[var(--text-secondary)] sm:text-lg">
                <strong className="font-bold text-[var(--text-primary)]">ذِهن</strong>{' '}
                عقل ثانٍ هادئ ومبني لعقول <span dir="ltr">ADHD</span> — ولكل ذهن مثقل بالمهام.
                يفرّغ الفوضى من رأسك، يضع أمامك مهمة واحدة الآن، ويساعدك على البدء بدقيقتين
                والاستئناف بلا ذنب.
              </p>

              <div className="flex flex-wrap items-center gap-3 pt-1">
                <Link
                  href={primaryHref}
                  className="cta-primary pressable inline-flex min-h-[48px] items-center justify-center gap-2 rounded-xl px-6 text-sm font-bold sm:text-base"
                >
                  <span>{primaryLabel}</span>
                  <ArrowLeft className="h-4 w-4 shrink-0" aria-hidden="true" />
                </Link>

                <a
                  href="#how-it-works"
                  className="inline-flex min-h-[48px] items-center rounded-xl px-3 text-sm font-semibold text-[var(--text-secondary)] smooth-t hover:text-[var(--text-primary)]"
                >
                  كيف يعمل؟
                </a>
              </div>

              <p className="text-xs font-medium text-[var(--text-muted)] sm:text-sm">
                مجاني تماماً · بدون بطاقة · يعمل فوراً بدون إعدادات معقدة
              </p>
            </div>

            <div className="lg:col-span-6">
              <HeroInteractivePreview />
            </div>
          </div>
        </section>

        {/* Beat 2: The 4-Step Calm Loop */}
        <section
          id="how-it-works"
          aria-labelledby="loop-heading"
          className="mx-auto max-w-6xl px-4 py-20 sm:px-6 sm:py-28"
        >
          <div className="max-w-2xl space-y-3 pb-12">
            <p className="text-xs font-bold" style={{ color: 'var(--accent-text)' }}>
              كيف يعمل ذِهن
            </p>
            <h2
              id="loop-heading"
              className="text-2xl font-bold leading-tight text-[var(--text-primary)] sm:text-3xl"
            >
              أربع خطوات هادئة تحمل عنك العبء الذهني
            </h2>
            <p className="text-sm leading-relaxed text-[var(--text-secondary)] sm:text-base">
              بدلاً من قوائم مهام لا تنتهي وإشعارات تزيد الضغط، صُمّم كل جزء في ذِهن
              لحماية ذاكرتك العاملة.
            </p>
          </div>

          <ol className="divide-y divide-[var(--border-subtle)] border-t border-[var(--border-subtle)]">
            {CALM_LOOP_STEPS.map((step) => (
              <li
                key={step.id}
                className="grid items-center gap-8 py-10 sm:py-12 lg:grid-cols-12 lg:gap-12"
              >
                <div className="lg:col-span-7 space-y-3">
                  <div className="flex items-baseline gap-3">
                    <span
                      className="font-ruqaa text-2xl leading-none"
                      style={{ color: 'var(--accent-text)' }}
                    >
                      {step.number}
                    </span>
                    <span className="text-xs font-semibold text-[var(--text-muted)]">
                      {step.subtitle}
                    </span>
                  </div>
                  <h3 className="text-xl font-bold text-[var(--text-primary)] sm:text-2xl">
                    {step.title}
                  </h3>
                  <p className="max-w-xl text-sm leading-[1.85] text-[var(--text-secondary)] sm:text-base">
                    {step.description}
                  </p>
                </div>

                <div className="lg:col-span-5">
                  <StepVisual stepId={step.id} />
                </div>
              </li>
            ))}
          </ol>
        </section>

        {/* Beat 3: Built for Your Rhythm */}
        <RhythmBand activeTheme={activeTheme} onThemeChange={setActiveTheme} />

        {/* Beat 4: Honest Free & Privacy + Compact FAQ */}
        <section
          id="faq"
          aria-labelledby="faq-heading"
          className="mx-auto max-w-6xl px-4 py-20 sm:px-6 sm:py-28"
        >
          <div className="grid gap-12 lg:grid-cols-12 lg:gap-16">
            <div className="lg:col-span-5 space-y-5">
              <div className="space-y-3">
                <p className="text-xs font-bold" style={{ color: 'var(--win-text)' }}>
                  شفافية وخصوصية
                </p>
                <h2
                  id="faq-heading"
                  className="text-2xl font-bold leading-tight text-[var(--text-primary)] sm:text-3xl"
                >
                  مجاني بدون مفاجآت، ومساحتك لك وحدك
                </h2>
                <p className="text-sm leading-[1.85] text-[var(--text-secondary)]">
                  لا نبيع انتباهك، ولا نقيّدك باشتراك، ولا نطلب مفتاح ذكاء اصطناعي كي تبدأ.
                </p>
              </div>

              <div className="space-y-3 pt-2 text-sm text-[var(--text-secondary)]">
                <div className="flex items-start gap-3">
                  <ShieldCheck
                    className="mt-0.5 h-5 w-5 shrink-0"
                    style={{ color: 'var(--win-text)' }}
                    aria-hidden="true"
                  />
                  <span>كل مستخدم يملك مساحة عمل معزولة تماماً عن غيره.</span>
                </div>
                <div className="flex items-start gap-3">
                  <Lock
                    className="mt-0.5 h-5 w-5 shrink-0"
                    style={{ color: 'var(--accent-text)' }}
                    aria-hidden="true"
                  />
                  <span>
                    خيار ربط مفتاحك الخاص (Gemini / Groq / OpenRouter) اختياري بالكامل،
                    ويُحفظ مشفّراً بخوارزمية <span dir="ltr">AES-256-GCM</span>.
                  </span>
                </div>
              </div>
            </div>

            <div className="lg:col-span-7 divide-y divide-[var(--border-subtle)] border-y border-[var(--border-subtle)]">
              {FAQ_ITEMS.map((item) => (
                <details key={item.id} className="group py-5">
                  <summary className="flex min-h-[44px] cursor-pointer list-none items-center justify-between gap-4 text-start text-base font-bold text-[var(--text-primary)]">
                    <span>{item.question}</span>
                    <ChevronDown
                      className="h-5 w-5 shrink-0 text-[var(--text-muted)] smooth-t group-open:rotate-180"
                      aria-hidden="true"
                    />
                  </summary>
                  <p className="mt-3 max-w-2xl text-sm leading-[1.85] text-[var(--text-secondary)]">
                    {item.answer}
                  </p>
                </details>
              ))}
            </div>
          </div>
        </section>

        {/* Calm Final CTA */}
        <section
          aria-labelledby="cta-heading"
          className="mx-auto max-w-4xl px-4 pb-24 pt-6 sm:px-6"
        >
          <div className="surface-monolith rounded-[32px] px-6 py-12 text-center sm:px-12 sm:py-16">
            <p className="font-ruqaa text-3xl leading-none" style={{ color: 'var(--accent-text)' }}>
              ذِهن
            </p>
            <h2
              id="cta-heading"
              className="mt-4 text-2xl font-bold leading-snug text-[var(--text-primary)] sm:text-3xl"
            >
              لا تحتاج ترتيب كل شيء اليوم.
            </h2>
            <p className="mx-auto mt-3 max-w-lg text-sm leading-relaxed text-[var(--text-secondary)] sm:text-base">
              فرّغ ما في رأسك الآن، واختر خطوة واحدة تستغرق دقيقتين فقط.
            </p>
            <div className="mt-7 flex justify-center">
              <Link
                href={primaryHref}
                className="cta-primary pressable inline-flex min-h-[48px] items-center justify-center gap-2 rounded-xl px-7 text-sm font-bold sm:text-base"
              >
                <span>{primaryLabel}</span>
                <ArrowLeft className="h-4 w-4 shrink-0" aria-hidden="true" />
              </Link>
            </div>
          </div>
        </section>
      </main>

      {/* Minimal Honest Footer */}
      <footer className="border-t border-[var(--border-subtle)] py-8">
        <div className="mx-auto flex max-w-6xl flex-col items-center justify-between gap-4 px-4 sm:flex-row sm:px-6">
          <div className="flex items-center gap-3">
            <DihnLogo variant="lockup" size="sm" />
            <span className="text-xs text-[var(--text-muted)]">
              مساحة عربية هادئة للتركيز وتنظيم الأفكار.
            </span>
          </div>

          <div className="flex items-center gap-4 text-sm text-[var(--text-secondary)]">
            <Link
              href="/register"
              className="inline-flex min-h-[44px] items-center smooth-t hover:text-[var(--text-primary)]"
            >
              إنشاء حساب
            </Link>
            <Link
              href="/login"
              className="inline-flex min-h-[44px] items-center smooth-t hover:text-[var(--text-primary)]"
            >
              تسجيل الدخول
            </Link>
          </div>
        </div>
      </footer>
    </div>
  );
}
