'use client';

import { SensoryTheme } from '@adhd-sec-brain/shared';
import { ArrowLeft, ChevronDown, Linkedin, Lock, Mail, ShieldCheck } from 'lucide-react';
import Link from 'next/link';
import { CSSProperties, useEffect, useState } from 'react';
import { getStoredAuthToken } from '../../lib/api-client';
import { playBreathingCompleteChime, playSoftTick } from '../../lib/focus-chime';
import { applyThemeToDocument, getCachedTheme } from '../../lib/theme-engine';
import { DihnLogo } from '../dihn-logo';
import { HeroInteractivePreview } from './hero-interactive-preview';
import { CALM_LOOP_STEPS, FAQ_ITEMS } from './landing-data';
import { LandingHeader } from './landing-header';
import { RhythmBand } from './rhythm-band';

const CLOSE_10_ITEMS = ['مراجعة الأخطاء', 'تصدير الملف', 'إرسال المسودة'] as const;

const RESET_ACTIONS = [
  {
    id: 'keep',
    label: 'أبقِها لليوم',
    reply: 'بقيت في يومك بهدوء — تذكّر أن خطوة واحدة تكفي.',
  },
  {
    id: 'later',
    label: 'انقلها لاحقاً',
    reply: 'نُقلت بعيداً عن نظرك حتى يعود لها الوقت المناسب.',
  },
  {
    id: 'vault',
    label: 'احفظها في الخزنة',
    reply: 'محفوظة بأمان في خزنة الذاكرة، ولن تضيع إذا احتجتها.',
  },
  {
    id: 'letgo',
    label: 'اتركها',
    reply: 'تم التخلي عنها بسلام — حذف ما لم يعد يهمك شجاعة، لا تقصير.',
  },
] as const;

const SANCTUARY_WHISPERS = [
  'خطوة دقيقتين اليوم تغلب خطة مثالية مؤجلة.',
  'التشتّت ليس تقصيراً منك — نظامك فقط كان بحاجة لهدوء.',
  'العودة بعد الانقطاع بداية جديدة، وليست سلسلة مكسورة.',
] as const;

function Close10Visual() {
  const [checked, setChecked] = useState<boolean[]>([false, false, false]);
  const allDone = checked.every(Boolean);

  const toggle = (index: number) => {
    setChecked((prev) => {
      const next = [...prev];
      next[index] = !next[index];
      playSoftTick(next[index]);
      return next;
    });
  };

  return (
    <div
      className={`surface-panel rounded-2xl p-5 space-y-3 text-xs smooth-t ${
        allDone ? 'celebrate-glow' : ''
      }`}
      style={allDone ? { borderColor: 'var(--win-border)' } : undefined}
    >
      <div className="flex items-center justify-between text-[var(--text-muted)]">
        <span>نقطة حفظ</span>
        <span style={{ color: allDone ? 'var(--win-text)' : 'var(--amber-text)' }}>
          {allDone ? 'مكتملة ✓' : 'آخر ١٠٪'}
        </span>
      </div>
      <p className="text-sm leading-relaxed text-[var(--text-secondary)]">
        «توقفت عند الفقرة الثانية — الخطوة القادمة عند العودة: إضافة المثال الأخير فقط.»
      </p>
      <div className="flex flex-wrap gap-2">
        {CLOSE_10_ITEMS.map((label, idx) => {
          const isChecked = checked[idx];
          return (
            <button
              key={label}
              type="button"
              onClick={() => toggle(idx)}
              aria-pressed={isChecked}
              className="pressable inline-flex min-h-[44px] items-center gap-2 rounded-xl border px-3 text-xs font-medium smooth-t"
              style={
                isChecked
                  ? {
                      borderColor: 'var(--win-border)',
                      backgroundColor: 'var(--win-soft)',
                      color: 'var(--win-text)',
                    }
                  : {
                      borderColor: 'var(--border-subtle)',
                      backgroundColor: 'var(--bg-pill)',
                      color: 'var(--text-secondary)',
                    }
              }
            >
              <span
                aria-hidden="true"
                className="flex h-4 w-4 shrink-0 items-center justify-center rounded border"
                style={{
                  borderColor: isChecked ? 'var(--win)' : 'var(--border-strong)',
                  backgroundColor: isChecked ? 'var(--win)' : 'transparent',
                  color: 'var(--win-on)',
                }}
              >
                {isChecked ? (
                  <svg
                    viewBox="0 0 16 16"
                    className="h-3 w-3"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="2.4"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  >
                    <path d="M3 8.5l3 3L13 4.5" className="check-draw" />
                  </svg>
                ) : null}
              </span>
              <span className={isChecked ? 'line-through opacity-85' : ''}>
                {label}
              </span>
            </button>
          );
        })}
      </div>
      <div aria-live="polite" className="min-h-[18px]">
        {allDone ? (
          <p className="panel-in font-semibold" style={{ color: 'var(--win-text)' }}>
            اكتملت آخر ١٠٪ — انتهت المهمة بهدوء.
          </p>
        ) : null}
      </div>
    </div>
  );
}

function ZeroShameResetVisual() {
  const [selectedId, setSelectedId] = useState<string>(RESET_ACTIONS[0].id);
  const selected =
    RESET_ACTIONS.find((a) => a.id === selectedId) ?? RESET_ACTIONS[0];

  return (
    <div className="surface-panel rounded-2xl p-5 space-y-3 text-xs">
      <div className="flex items-center justify-between text-[var(--text-muted)]">
        <span>بداية اليوم المنطقي: ٤:٠٠ فجراً</span>
        <span style={{ color: 'var(--win-text)' }}>٠ سلاسل</span>
      </div>
      <div className="flex flex-wrap gap-2">
        {RESET_ACTIONS.map((action) => {
          const active = action.id === selectedId;
          return (
            <button
              key={action.id}
              type="button"
              onClick={() => {
                setSelectedId(action.id);
                playSoftTick(true);
              }}
              aria-pressed={active}
              className="pressable min-h-[44px] rounded-xl border px-3 text-xs font-semibold smooth-t"
              style={
                active
                  ? {
                      borderColor: 'var(--win-border)',
                      backgroundColor: 'var(--win-soft)',
                      color: 'var(--text-primary)',
                    }
                  : {
                      borderColor: 'var(--border-subtle)',
                      backgroundColor: 'var(--bg-pill)',
                      color: 'var(--text-secondary)',
                    }
              }
            >
              {action.label}
            </button>
          );
        })}
      </div>
      <p
        key={selected.id}
        aria-live="polite"
        className="panel-in pt-1 text-xs leading-relaxed text-[var(--text-secondary)]"
      >
        {selected.reply}
      </p>
    </div>
  );
}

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
      return <Close10Visual />;
    case 'return':
    default:
      return <ZeroShameResetVisual />;
  }
}

export function LandingPage() {
  const [activeTheme, setActiveTheme] = useState<SensoryTheme>(SensoryTheme.OBSIDIAN);
  const [hasToken, setHasToken] = useState(false);
  const [whisperIdx, setWhisperIdx] = useState<number | null>(null);

  useEffect(() => {
    const cached = getCachedTheme();
    const initial = cached ?? SensoryTheme.OBSIDIAN;
    setActiveTheme(initial);
    applyThemeToDocument(initial);
    setHasToken(Boolean(getStoredAuthToken()));
  }, []);

  const primaryHref = hasToken ? '/app' : '/register';
  const primaryLabel = hasToken ? 'افتح مساحتك' : 'ابدأ مساحتك مجاناً';

  const handleWhisperClick = () => {
    setWhisperIdx((prev) =>
      prev === null ? 0 : (prev + 1) % SANCTUARY_WHISPERS.length,
    );
    playBreathingCompleteChime();
  };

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
            <div className="min-w-0 lg:col-span-6 space-y-6">
              <div
                className="landing-fade-up inline-flex items-center gap-2 text-xs font-semibold text-[var(--text-muted)]"
                style={{ '--enter-delay': '0ms' } as CSSProperties}
              >
                <span
                  aria-hidden="true"
                  className="h-1.5 w-1.5 rounded-full"
                  style={{ backgroundColor: 'var(--accent)' }}
                />
                <span>مساعد تنفيذي خارجي · عربي أولاً</span>
              </div>

              <h1
                id="hero-heading"
                className="landing-fade-up text-3xl font-bold leading-[1.28] text-[var(--text-primary)] sm:text-4xl lg:text-[2.75rem]"
                style={{ '--enter-delay': '60ms' } as CSSProperties}
              >
                حين تزدحم الأفكار ويصعب البدء،
                <span
                  className="mt-3 block font-ruqaa text-[1.16em] font-normal leading-[1.35]"
                  style={{ color: 'var(--accent-text)' }}
                >
                  خطوة واحدة هادئة تكفي
                </span>
              </h1>

              <p
                className="landing-fade-up max-w-xl text-base leading-[1.85] text-[var(--text-secondary)] sm:text-lg"
                style={{ '--enter-delay': '120ms' } as CSSProperties}
              >
                <strong className="font-bold text-[var(--text-primary)]">ذِهن</strong>{' '}
                عقل ثانٍ هادئ ومبني لعقول <span dir="ltr">ADHD</span> — ولكل ذهن مثقل بالمهام.
                يفرّغ الفوضى من رأسك، يضع أمامك مهمة واحدة الآن، ويساعدك على البدء بدقيقتين
                والاستئناف بلا ذنب.
              </p>

              <div
                className="landing-fade-up flex flex-wrap items-center gap-3 pt-1"
                style={{ '--enter-delay': '170ms' } as CSSProperties}
              >
                <Link
                  href={primaryHref}
                  className="group cta-primary pressable inline-flex min-h-[48px] items-center justify-center gap-2 rounded-xl px-6 text-sm font-bold sm:text-base"
                >
                  <span>{primaryLabel}</span>
                  <ArrowLeft
                    className="h-4 w-4 shrink-0 smooth-t group-hover:-translate-x-1"
                    aria-hidden="true"
                  />
                </Link>

                <a
                  href="#how-it-works"
                  className="inline-flex min-h-[48px] items-center rounded-xl px-3 text-sm font-semibold text-[var(--text-secondary)] smooth-t hover:text-[var(--text-primary)]"
                >
                  كيف يعمل؟
                </a>
              </div>

              <p
                className="landing-fade-up text-xs font-medium text-[var(--text-muted)] sm:text-sm"
                style={{ '--enter-delay': '210ms' } as CSSProperties}
              >
                مجاني تماماً · بدون بطاقة · يعمل فوراً بدون إعدادات معقدة
              </p>
            </div>

            <div
              className="landing-fade-up min-w-0 lg:col-span-6"
              style={{ '--enter-delay': '140ms' } as CSSProperties}
            >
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

        {/* Calm Final CTA with quiet sanctuary whisper Easter egg */}
        <section
          aria-labelledby="cta-heading"
          className="mx-auto max-w-4xl px-4 pb-24 pt-6 sm:px-6"
        >
          <div className="surface-monolith rounded-[32px] px-6 py-12 text-center sm:px-12 sm:py-16">
            <button
              type="button"
              onClick={handleWhisperClick}
              aria-label="رسالة هدوء من ذِهن"
              title="اضغط لرسالة هدوء"
              className="pressable inline-flex min-h-[44px] min-w-[44px] items-center justify-center rounded-xl px-3 font-ruqaa text-3xl leading-none smooth-t hover:opacity-85"
              style={{ color: 'var(--accent-text)' }}
            >
              ذِهن
            </button>

            <div aria-live="polite" className="min-h-[22px] mt-1">
              {whisperIdx !== null ? (
                <p
                  key={whisperIdx}
                  className="panel-in text-xs font-medium"
                  style={{ color: 'var(--win-text)' }}
                >
                  {SANCTUARY_WHISPERS[whisperIdx]}
                </p>
              ) : null}
            </div>

            <h2
              id="cta-heading"
              className="mt-3 text-2xl font-bold leading-snug text-[var(--text-primary)] sm:text-3xl"
            >
              لا تحتاج ترتيب كل شيء اليوم.
            </h2>
            <p className="mx-auto mt-3 max-w-lg text-sm leading-relaxed text-[var(--text-secondary)] sm:text-base">
              فرّغ ما في رأسك الآن، واختر خطوة واحدة تستغرق دقيقتين فقط.
            </p>
            <div className="mt-7 flex justify-center">
              <Link
                href={primaryHref}
                className="group cta-primary pressable inline-flex min-h-[48px] items-center justify-center gap-2 rounded-xl px-7 text-sm font-bold sm:text-base"
              >
                <span>{primaryLabel}</span>
                <ArrowLeft
                  className="h-4 w-4 shrink-0 smooth-t group-hover:-translate-x-1"
                  aria-hidden="true"
                />
              </Link>
            </div>
          </div>
        </section>
      </main>

      {/* Minimal Honest Footer with Creator Credit & Contact */}
      <footer className="border-t border-[var(--border-subtle)] py-10">
        <div className="mx-auto max-w-6xl px-4 sm:px-6 space-y-6">
          <div className="flex flex-col items-center justify-between gap-6 sm:flex-row">
            <div className="flex flex-col items-center gap-2 sm:items-start">
              <div className="flex items-center gap-3">
                <DihnLogo variant="lockup" size="sm" />
                <span className="text-xs text-[var(--text-muted)]">
                  مساحة عربية هادئة للتركيز وتنظيم الأفكار.
                </span>
              </div>
            </div>

            <div className="flex flex-wrap items-center justify-center gap-x-5 gap-y-2 text-sm text-[var(--text-secondary)]">
              <Link
                href="/register"
                className="inline-flex min-h-[44px] items-center rounded-lg px-1 smooth-t hover:text-[var(--text-primary)]"
              >
                إنشاء حساب
              </Link>
              <Link
                href="/login"
                className="inline-flex min-h-[44px] items-center rounded-lg px-1 smooth-t hover:text-[var(--text-primary)]"
              >
                تسجيل الدخول
              </Link>

              <span
                aria-hidden="true"
                className="hidden h-4 w-px bg-[var(--border-subtle)] sm:inline-block"
              />

              <span className="text-xs font-semibold text-[var(--text-muted)]">
                تواصل معنا
              </span>
              <a
                href="mailto:mohmedaref2003@gmail.com"
                className="inline-flex min-h-[44px] items-center gap-1.5 rounded-lg px-1 smooth-t hover:text-[var(--text-primary)]"
              >
                <Mail className="h-4 w-4 shrink-0" aria-hidden="true" />
                <span>البريد الإلكتروني</span>
              </a>
              <a
                href="https://www.linkedin.com/in/mohamed-aref31"
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex min-h-[44px] items-center gap-1.5 rounded-lg px-1 smooth-t hover:text-[var(--text-primary)]"
              >
                <Linkedin className="h-4 w-4 shrink-0" aria-hidden="true" />
                <span>LinkedIn</span>
              </a>
            </div>
          </div>

          <div className="flex flex-col items-center justify-between gap-2 border-t border-[var(--border-subtle)] pt-5 text-xs text-[var(--text-muted)] sm:flex-row">
            <p className="inline-flex flex-wrap items-center justify-center gap-1">
              <span>بواسطة</span>
              <a
                href="https://www.linkedin.com/in/mohamed-aref31"
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex min-h-[44px] items-center rounded-lg px-1 font-semibold text-[var(--text-secondary)] underline-offset-4 smooth-t hover:text-[var(--text-primary)] hover:underline"
              >
                محمد عارف
              </a>
            </p>
            <a
              href="mailto:mohmedaref2003@gmail.com"
              dir="ltr"
              className="inline-flex min-h-[44px] items-center rounded-lg px-1 text-[var(--text-secondary)] underline-offset-4 smooth-t hover:text-[var(--text-primary)] hover:underline"
            >
              mohmedaref2003@gmail.com
            </a>
          </div>
        </div>
      </footer>
    </div>
  );
}
