import {
  BrainDumpTriageSchema,
  CoachingTone,
  GoalNextStepSchema,
  MemoryNoteKind,
  RefocusSchema,
  TaskEnergyCost,
  UnblockSchema,
  WrapUpSchema,
} from '@adhd-sec-brain/shared';
import { AiProviderAdapter, AiRateLimitError } from './ai-provider.port';
import { AiRouterService } from './ai-router.service';
import { DeterministicProvider } from './providers/deterministic.provider';

describe('AiRouterService (public completeStructured seam)', () => {
  it('returns parsed output from the first configured healthy provider', async () => {
    const geminiMock: AiProviderAdapter = {
      name: 'gemini',
      isConfigured: () => true,
      generateJson: jest.fn().mockResolvedValue(
        JSON.stringify({
          entryStep: 'افتح الـ PR واكتب عنواناً من ٣ كلمات فقط',
          estimatedMinutes: 2,
        }),
      ),
    };

    const router = new AiRouterService([geminiMock], new DeterministicProvider(), 'gemini,deterministic');
    const result = await router.completeStructured(
      {
        operation: 'unblock',
        systemPrompt: 'sys',
        userPrompt: 'usr',
        jsonSchemaHint: '{}',
      },
      UnblockSchema,
    );

    expect(result.providerUsed).toBe('gemini');
    expect(result.data.entryStep).toBe('افتح الـ PR واكتب عنواناً من ٣ كلمات فقط');
    expect(result.data.estimatedMinutes).toBe(2);
  });

  it('circuit-breaks a rate-limited provider and falls back to the next provider', async () => {
    const geminiMock: AiProviderAdapter = {
      name: 'gemini',
      isConfigured: () => true,
      generateJson: jest.fn().mockRejectedValue(new AiRateLimitError('gemini', '429')),
    };
    const groqMock: AiProviderAdapter = {
      name: 'groq',
      isConfigured: () => true,
      generateJson: jest.fn().mockResolvedValue(
        JSON.stringify({
          steps: ['راجع الأرقام', 'صدّر الملف', 'ابعت الإيميل'],
        }),
      ),
    };

    const router = new AiRouterService(
      [geminiMock, groqMock],
      new DeterministicProvider(),
      'gemini,groq,deterministic',
    );

    const first = await router.completeStructured(
      { operation: 'wrap_up', systemPrompt: 's', userPrompt: 'u', jsonSchemaHint: '{}' },
      WrapUpSchema,
    );
    const second = await router.completeStructured(
      { operation: 'wrap_up', systemPrompt: 's', userPrompt: 'u2', jsonSchemaHint: '{}' },
      WrapUpSchema,
    );

    expect(first.providerUsed).toBe('groq');
    expect(first.data.steps).toHaveLength(3);
    expect(second.providerUsed).toBe('groq');
    expect(geminiMock.generateJson).toHaveBeenCalledTimes(1);
  });

  it('performs one repair retry when a provider returns malformed JSON before succeeding', async () => {
    const geminiMock: AiProviderAdapter = {
      name: 'gemini',
      isConfigured: () => true,
      generateJson: jest
        .fn()
        .mockResolvedValueOnce('not valid json {{{')
        .mockResolvedValueOnce(
          JSON.stringify({ refocusMessage: 'خذ نفساً وارجع لخطوة العرض فقط.' }),
        ),
    };

    const router = new AiRouterService([geminiMock], new DeterministicProvider(), 'gemini,deterministic');
    const result = await router.completeStructured(
      { operation: 'refocus', systemPrompt: 's', userPrompt: 'u', jsonSchemaHint: '{}' },
      RefocusSchema,
    );

    expect(result.providerUsed).toBe('gemini');
    expect(result.data.refocusMessage).toBe('خذ نفساً وارجع لخطوة العرض فقط.');
    expect(geminiMock.generateJson).toHaveBeenCalledTimes(2);
  });

  it('falls back to DeterministicProvider for Arabic+English Brain Dump, Goals, and Parked Captures', async () => {
    const router = new AiRouterService([], new DeterministicProvider(), 'gemini,deterministic');

    const result = await router.completeStructured(
      {
        operation: 'triage',
        systemPrompt: 's',
        userPrompt: 'لازم أراجع الـ PR اليوم، وفكرة أضيف dark mode، وهدفي أقرأ كتاب العادات الذرية',
        jsonSchemaHint: '{}',
      },
      BrainDumpTriageSchema,
      {
        fallbackInput: {
          rawText: 'لازم أراجع الـ PR اليوم، وفكرة أضيف dark mode، وهدفي أقرأ كتاب العادات الذرية',
          activeGoalTitles: ['قراءة كتاب العادات الذرية'],
        },
      },
    );

    expect(result.providerUsed).toBe('deterministic');
    expect(result.data.tasks.length).toBeGreaterThanOrEqual(1);
    expect(result.data.parkedCaptures.some((p) => p.title.includes('dark mode'))).toBe(true);
    expect(result.data.newGoals.some((g) => g.title.includes('العادات الذرية'))).toBe(true);

    const nextStep = await router.completeStructured(
      {
        operation: 'goal_next_step',
        systemPrompt: 's',
        userPrompt: 'تعلم الإنجليزية',
        jsonSchemaHint: '{}',
      },
      GoalNextStepSchema,
      { fallbackInput: { goalTitle: 'تعلم الإنجليزية' } },
    );

    expect(nextStep.providerUsed).toBe('deterministic');
    expect(nextStep.data.title.length).toBeGreaterThan(0);
    expect(nextStep.data.entryStep.length).toBeGreaterThan(0);
  });

  it('infers task energyCost, Memory Note kind/tags, and adapts coachingTone in fallback', async () => {
    const router = new AiRouterService([], new DeterministicProvider(), 'deterministic');

    const dump = await router.completeStructured(
      { operation: 'triage', systemPrompt: 's', userPrompt: 'u', jsonSchemaHint: '{}' },
      BrainDumpTriageSchema,
      {
        fallbackInput: {
          rawText: 'اتصال سريع بالبنك، وبناء API جديد، وملاحظة: https://example.com #مرجع',
          activeGoalTitles: [],
          coachingTone: CoachingTone.DIRECT,
        },
      },
    );

    expect(dump.data.tasks[0]?.energyCost).toBe(TaskEnergyCost.LOW);
    expect(dump.data.tasks[1]?.energyCost).toBe(TaskEnergyCost.HIGH);
    expect(dump.data.parkedCaptures[0]?.kind).toBe(MemoryNoteKind.LINK);
    expect(dump.data.parkedCaptures[0]?.tags).toContain('مرجع');
    expect(dump.data.summary).toContain('فوراً');

    const refocusCalm = await router.completeStructured(
      { operation: 'refocus', systemPrompt: 's', userPrompt: 'u', jsonSchemaHint: '{}' },
      RefocusSchema,
      {
        fallbackInput: {
          taskTitle: 'مراجعة الكود',
          coachingTone: CoachingTone.CALM,
        },
      },
    );
    expect(refocusCalm.data.refocusMessage).toContain('خطوتك الحالية');
  });
});
