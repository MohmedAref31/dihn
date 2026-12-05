'use client';

import { AiKeyStatusDto, AiProviderName } from '@adhd-sec-brain/shared';
import { KeyRound, ShieldCheck, X } from 'lucide-react';
import { FormEvent, useState } from 'react';

interface Props {
  open: boolean;
  keys: AiKeyStatusDto[];
  onClose: () => void;
  onSaveKey: (provider: AiProviderName, apiKey: string) => Promise<void>;
  onDeleteKey: (provider: AiProviderName) => Promise<void>;
}

const PROVIDER_META: Array<{
  provider: AiProviderName;
  label: string;
  hint: string;
  url: string;
  urlLabel: string;
}> = [
  {
    provider: 'gemini',
    label: 'Google Gemini',
    hint: 'الأفضل للتفريغ العربي والرسائل الصوتية.',
    url: 'https://aistudio.google.com/apikey',
    urlLabel: 'مفتاح مجاني من AI Studio',
  },
  {
    provider: 'groq',
    label: 'Groq (Llama)',
    hint: 'سريع جداً ومجاني كمساعد احتياطي للترتيب.',
    url: 'https://console.groq.com/keys',
    urlLabel: 'مفتاح مجاني من Groq',
  },
  {
    provider: 'openrouter',
    label: 'OpenRouter',
    hint: 'يدعم نماذج مجانية متعددة كخيار إضافي.',
    url: 'https://openrouter.ai/keys',
    urlLabel: 'مفتاح مجاني من OpenRouter',
  },
];

export function AiSettingsModal({
  open,
  keys,
  onClose,
  onSaveKey,
  onDeleteKey,
}: Props) {
  const [inputs, setInputs] = useState<Record<AiProviderName, string>>({
    gemini: '',
    groq: '',
    openrouter: '',
  });
  const [busyProvider, setBusyProvider] = useState<AiProviderName | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  if (!open) return null;

  const statusMap = new Map(keys.map((k) => [k.provider, k]));

  const handleSave = async (e: FormEvent, provider: AiProviderName) => {
    e.preventDefault();
    const raw = inputs[provider]?.trim();
    if (!raw) return;
    setBusyProvider(provider);
    setErrorMsg(null);
    try {
      await onSaveKey(provider, raw);
      setInputs((prev) => ({ ...prev, [provider]: '' }));
    } catch (err) {
      setErrorMsg(
        err instanceof Error ? err.message : 'تعذر حفظ المفتاح.',
      );
    } finally {
      setBusyProvider(null);
    }
  };

  const handleDelete = async (provider: AiProviderName) => {
    setBusyProvider(provider);
    setErrorMsg(null);
    try {
      await onDeleteKey(provider);
    } catch (err) {
      setErrorMsg(
        err instanceof Error ? err.message : 'تعذر حذف المفتاح.',
      );
    } finally {
      setBusyProvider(null);
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/70 backdrop-blur-sm flex items-center justify-center p-4">
      <div className="w-full max-w-lg rounded-3xl bg-[#1A1518] border border-white/12 p-5 sm:p-6 space-y-5 shadow-2xl max-h-[90vh] overflow-y-auto">
        <div className="flex items-start justify-between gap-3">
          <div className="space-y-1">
            <h2 className="text-base font-bold text-[#FAF6F8] flex items-center gap-2">
              <KeyRound className="w-4 h-4 text-[#FDA4AF]" />
              <span>مفاتيح الذكاء الاصطناعي الخاصة بك</span>
            </h2>
            <p className="text-xs text-[#9E9398] leading-relaxed flex items-center gap-1.5">
              <ShieldCheck className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
              <span>
                تُشفّر مفاتيحك بـ AES-256-GCM في قاعدة البيانات ولا تُعرض أو تُشارك مع أي مستخدم آخر.
              </span>
            </p>
          </div>
          <button
            type="button"
            aria-label="إغلاق"
            onClick={onClose}
            className="p-1.5 rounded-lg text-[#9E9398] hover:text-white hover:bg-white/[0.06]"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {errorMsg ? (
          <div className="rounded-xl bg-[#E12D48]/12 border border-[#E12D48]/30 px-3 py-2 text-xs text-[#FDA4AF]">
            {errorMsg}
          </div>
        ) : null}

        <div className="space-y-3">
          {PROVIDER_META.map((meta) => {
            const status = statusMap.get(meta.provider);
            const configured = Boolean(status?.configured);
            const busy = busyProvider === meta.provider;
            return (
              <form
                key={meta.provider}
                onSubmit={(e) => handleSave(e, meta.provider)}
                className="rounded-2xl bg-white/[0.03] border border-white/[0.07] p-3.5 space-y-2.5"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <div className="text-xs font-bold text-[#FAF6F8] flex items-center gap-2">
                      <span>{meta.label}</span>
                      {configured ? (
                        <span className="text-[10px] px-2 py-0.5 rounded-full bg-emerald-500/15 text-emerald-300 font-medium">
                          مُفعّل ({status?.keyHint})
                        </span>
                      ) : (
                        <span className="text-[10px] px-2 py-0.5 rounded-full bg-white/[0.06] text-[#9E9398]">
                          غير مضاف
                        </span>
                      )}
                    </div>
                    <p className="text-[11px] text-[#8E8388] mt-0.5">{meta.hint}</p>
                  </div>
                  <a
                    href={meta.url}
                    target="_blank"
                    rel="noreferrer"
                    className="text-[11px] text-[#FDA4AF] hover:underline"
                  >
                    {meta.urlLabel} ↗
                  </a>
                </div>

                <div className="flex items-center gap-2">
                  <input
                    type="password"
                    dir="ltr"
                    value={inputs[meta.provider]}
                    onChange={(e) =>
                      setInputs((prev) => ({
                        ...prev,
                        [meta.provider]: e.target.value,
                      }))
                    }
                    placeholder={
                      configured
                        ? 'أدخل مفتاحاً جديداً لاستبدال الحالي'
                        : 'ألصق مفتاح API هنا...'
                    }
                    className="flex-1 bg-[#121012] border border-white/10 focus:border-[#E12D48]/60 rounded-xl px-3 py-1.5 text-xs text-[#FAF6F8] outline-none placeholder:text-[#6E656A]"
                  />
                  <button
                    type="submit"
                    disabled={busy || !inputs[meta.provider].trim()}
                    className="px-3 py-1.5 rounded-xl bg-[#E12D48] hover:bg-[#C8233C] disabled:opacity-45 text-white text-xs font-semibold shrink-0"
                  >
                    {busy ? '...' : 'حفظ'}
                  </button>
                  {configured ? (
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() => handleDelete(meta.provider)}
                      className="px-2.5 py-1.5 rounded-xl bg-white/[0.06] hover:bg-[#E12D48]/20 text-xs text-[#D8CFD3] hover:text-[#FDA4AF] shrink-0"
                    >
                      حذف
                    </button>
                  ) : null}
                </div>
              </form>
            );
          })}
        </div>

        <p className="text-[11px] text-[#8E8388] leading-relaxed">
          ملاحظة: إذا لم تضف أي مفتاح، سيعمل ذِهن بالوضع المجاني التلقائي بدون استهلاك أي مفاتيح خارجية.
        </p>
      </div>
    </div>
  );
}
