import {
  BrainDumpTriageAiOutput,
  CoachingTone,
  GoalHorizon,
  GoalNextStepAiOutput,
  MemoryNoteKind,
  RefocusAiOutput,
  TaskEnergyCost,
  UnblockAiOutput,
  WrapUpAiOutput,
} from '@adhd-sec-brain/shared';
import { Injectable } from '@nestjs/common';
import { AiStructuredRequest } from '../ai-provider.port';

export interface DeterministicFallbackInput {
  rawText?: string;
  activeGoalTitles?: string[];
  taskTitle?: string;
  currentEntryStep?: string;
  goalTitle?: string;
  horizon?: GoalHorizon;
  coachingTone?: CoachingTone;
}

@Injectable()
export class DeterministicProvider {
  readonly name = 'deterministic';

  generate(
    operation: AiStructuredRequest['operation'],
    input: DeterministicFallbackInput,
  ):
    | BrainDumpTriageAiOutput
    | UnblockAiOutput
    | WrapUpAiOutput
    | RefocusAiOutput
    | GoalNextStepAiOutput {
    const tone = input.coachingTone ?? CoachingTone.WARM;
    switch (operation) {
      case 'triage':
        return this.triageDump(
          input.rawText ?? '',
          input.activeGoalTitles ?? [],
          tone,
        );
      case 'unblock':
        return this.unblockTask(
          input.taskTitle ?? 'المهمة الحالية',
          input.currentEntryStep,
        );
      case 'wrap_up':
        return this.wrapUpTask(input.taskTitle ?? 'المهمة الحالية');
      case 'refocus':
        return this.refocus(input.taskTitle ?? 'المهمة الحالية', tone);
      case 'goal_next_step':
        return this.goalNextStep(input.goalTitle ?? 'الهدف الحالي');
      default:
        return this.unblockTask(input.taskTitle ?? 'المهمة الحالية');
    }
  }

  private triageDump(
    rawText: string,
    activeGoalTitles: string[],
    tone: CoachingTone,
  ): BrainDumpTriageAiOutput {
    const clauses = rawText
      .split(/[\n،,;؛]+|\s+(?:و|ثم)\s+(?=(?:لازم|أ|ا|فكرة|ملاحظة|مذكرة|هدفي|عايز|اريد|need|todo|idea|note))/gi)
      .map((s) => s.trim())
      .filter((s) => s.length > 0);

    const tasks: BrainDumpTriageAiOutput['tasks'] = [];
    const parkedCaptures: BrainDumpTriageAiOutput['parkedCaptures'] = [];
    const newGoals: BrainDumpTriageAiOutput['newGoals'] = [];

    for (const rawClause of clauses) {
      const clause = rawClause
        .replace(/^و(?=(?:فكرة|ملاحظة|مذكرة|هدفي|هدف|لازم|محتاج|عايز|عاوز|أريد))/, '')
        .trim();
      if (this.isGoalClause(clause)) {
        const cleanTitle = clause
          .replace(/^(?:هدفي|هدف|عايز\s+أخلص|عاوز\s+أخلص|أريد\s+أن|my goal is|goal:)\s*/i, '')
          .trim();
        const horizon = this.detectHorizon(clause);
        newGoals.push({
          title: (cleanTitle || clause).slice(0, 160),
          horizon,
          targetAt: null,
        });
        continue;
      }

      if (this.isIdeaOrTangent(clause)) {
        const isExplicitNote = /^(?:ملاحظة|مذكرة|note:)/i.test(clause);
        const hasUrl = /https?:\/\/\S+/i.test(clause);
        const cleanIdea = clause
          .replace(/^(?:فكرة|ملاحظة|مذكرة|تذكير جانبي|idea:|note:)\s*:?\s*/i, '')
          .trim();
        const noteTitle = (cleanIdea || clause).slice(0, 200);
        const matchedGoal = this.matchGoalTitle(noteTitle, activeGoalTitles);
        parkedCaptures.push({
          title: noteTitle,
          body: cleanIdea.length > 140 ? cleanIdea.slice(0, 2000) : null,
          kind: hasUrl
            ? MemoryNoteKind.LINK
            : isExplicitNote
              ? MemoryNoteKind.NOTE
              : MemoryNoteKind.IDEA,
          tags: this.extractSimpleTags(noteTitle),
          matchedGoalTitle: matchedGoal,
        });
        continue;
      }

      const cleanTask = clause
        .replace(/^(?:لازم|محتاج|يجب\s+أن|need to|must)\s+/i, '')
        .trim();
      const isUrgent = /(?:اليوم|النهارده|فوراً|عاجل|بكرة|غداً|today|urgent|asap|pr)/i.test(
        clause,
      );
      const matchedGoal = this.matchGoalTitle(cleanTask, activeGoalTitles);
      const energyCost = this.inferEnergyCost(cleanTask);

      tasks.push({
        title: (cleanTask || clause).slice(0, 200),
        suggestedBucket: isUrgent ? 'TODAY' : 'LATER',
        entryStep: `افتح ما يخص "${(cleanTask || clause).slice(0, 70)}" ونفّذ أصغر خطوة لمدة دقيقتين فقط`,
        estimatedMinutes: energyCost === TaskEnergyCost.LOW ? 5 : energyCost === TaskEnergyCost.HIGH ? 25 : 10,
        energyCost,
        dueAt: null,
        matchedGoalTitle: matchedGoal,
      });
    }

    if (tasks.length === 0 && parkedCaptures.length === 0 && newGoals.length === 0) {
      const clean = rawText.trim().slice(0, 200) || 'مهمة جديدة';
      const energyCost = this.inferEnergyCost(clean);
      tasks.push({
        title: clean,
        suggestedBucket: 'TODAY',
        entryStep: `ابدأ بأبسط جزء في "${clean.slice(0, 70)}" لمدة دقيقتين فقط`,
        estimatedMinutes: 5,
        energyCost,
        dueAt: null,
        matchedGoalTitle: null,
      });
    }

    const summary =
      tone === CoachingTone.DIRECT
        ? `تم الفرز فوراً: ${tasks.length} مهام، ${parkedCaptures.length} في الذاكرة، ${newGoals.length} أهداف.`
        : tone === CoachingTone.CALM
          ? `فرز محلي: ${tasks.length} مهام • ${parkedCaptures.length} مذكرات • ${newGoals.length} أهداف.`
          : `فرّغت عقلك بهدوء: ${tasks.length} مهام، ${parkedCaptures.length} في خزنة الذاكرة، ${newGoals.length} أهداف.`;

    return {
      summary,
      tasks: tasks.slice(0, 12),
      parkedCaptures: parkedCaptures.slice(0, 12),
      newGoals: newGoals.slice(0, 5),
    };
  }

  private unblockTask(taskTitle: string, currentEntryStep?: string): UnblockAiOutput {
    const shortTitle = taskTitle.slice(0, 75);
    const ladder = this.isMostlyLatin(taskTitle)
      ? [
          `Open what is needed for "${shortTitle}" and write just one rough line for 2 minutes`,
          `Open only the tab or file for "${shortTitle}" and type a 3-word draft heading`,
          `Sit with "${shortTitle}" open for 30 seconds and pick just one tiny word to start`,
        ]
      : [
          `افتح الملف أو المكان المرتبط بـ "${shortTitle}" واكتب كلمة واحدة أو سطراً واحداً فقط بدون أي تنسيق`,
          `افتح فقط التبويب أو الورقة الخاصة بـ "${shortTitle}" واكتب عنواناً من ٣ كلمات لا غير`,
          `اجلس أمام "${shortTitle}" لـ ٣٠ ثانية فقط وجهّز الأداة بدون أي ضغط للكتابة`,
        ];

    const currentIdx = currentEntryStep ? ladder.indexOf(currentEntryStep.trim()) : -1;
    const nextIdx = currentIdx === -1 ? 0 : (currentIdx + 1) % ladder.length;
    return {
      entryStep: ladder[nextIdx],
      estimatedMinutes: nextIdx === 0 ? 2 : 1,
    };
  }

  private wrapUpTask(taskTitle: string): WrapUpAiOutput {
    const shortTitle = taskTitle.slice(0, 60);
    if (this.isMostlyLatin(taskTitle)) {
      return {
        steps: [
          `Quickly verify the key detail in "${shortTitle}"`,
          'Save or export a cleanly named final version',
          'Send or close with one brief wrap-up note',
        ],
      };
    }
    return {
      steps: [
        `مراجعة سريعة لأهم تفصيلة في "${shortTitle}"`,
        'حفظ أو تصدير النسخة النهائية باسم واضح',
        'إرسال أو إغلاق المهمة بجملة ختامية قصيرة',
      ],
    };
  }

  private refocus(taskTitle: string, tone: CoachingTone): RefocusAiOutput {
    const shortTitle = taskTitle.slice(0, 90);
    if (this.isMostlyLatin(taskTitle)) {
      return {
        refocusMessage: `Distraction parked safely. Take a breath and return gently to: ${shortTitle}`,
      };
    }
    if (tone === CoachingTone.DIRECT) {
      return {
        refocusMessage: `ركنا التشتّت جانباً — لنعد مباشرة إلى دقيقتين في: ${shortTitle}`,
      };
    }
    if (tone === CoachingTone.CALM) {
      return {
        refocusMessage: `حُفظ التشتّت في الذاكرة. خطوتك الحالية: ${shortTitle}`,
      };
    }
    return {
      refocusMessage: `حفظنا التشتّت بهدوء. خذ نفساً قصيراً وارجع لخطوتك الحالية في: ${shortTitle}`,
    };
  }

  private goalNextStep(goalTitle: string): GoalNextStepAiOutput {
    const shortGoal = goalTitle.slice(0, 80);
    if (this.isMostlyLatin(goalTitle)) {
      return {
        title: `10-minute focus session on: ${shortGoal}`,
        entryStep: `Open "${shortGoal}" materials and finish just the first paragraph or 2-minute drill`,
        estimatedMinutes: 10,
        energyCost: TaskEnergyCost.LOW,
      };
    }
    return {
      title: `جلسة قصيرة (١٠ دقائق) للتقدم في: ${shortGoal}`,
      entryStep: `جهّز أدوات "${shortGoal}" وابدأ بأول فقرة أو تمرين واحد فقط لمدة دقيقتين`,
      estimatedMinutes: 10,
      energyCost: TaskEnergyCost.LOW,
    };
  }

  inferEnergyCost(text: string): TaskEnergyCost {
    const lower = text.toLowerCase();
    if (
      /(?:اتصال|مكالمة|رد|إيميل|رسالة|شراء|حجز|دفع|ترتيب|مراجعة سريعة|call|email|reply|pay|buy|book|ping|quick)/i.test(
        lower,
      )
    ) {
      return TaskEnergyCost.LOW;
    }
    if (
      /(?:بناء|تصميم|تطوير|تقرير|دراسة|بحث|برمجة|كتابة|مشروع|تحليل|إصلاح|build|design|write|report|study|debug|architect|refactor)/i.test(
        lower,
      )
    ) {
      return TaskEnergyCost.HIGH;
    }
    return TaskEnergyCost.MEDIUM;
  }

  extractSimpleTags(text: string): string[] {
    const tags: string[] = [];
    const hashtags = text.match(/#[\p{L}\p{N}_-]+/gu) ?? [];
    for (const h of hashtags.slice(0, 3)) {
      tags.push(h.replace(/^#/, '').slice(0, 30));
    }
    if (tags.length === 0 && /https?:\/\//i.test(text)) {
      tags.push('رابط');
    }
    return tags;
  }

  private isMostlyLatin(text: string): boolean {
    const arabicChars = (text.match(/[\u0600-\u06FF]/g) ?? []).length;
    const latinChars = (text.match(/[A-Za-z]/g) ?? []).length;
    return latinChars > 0 && arabicChars === 0;
  }

  private isGoalClause(text: string): boolean {
    return /(?:^|\s)(?:هدفي|هدف|goal:|my goal|أقرأ كتاب|قراءة كتاب|أتعلم|تعلم\s+)/i.test(text);
  }

  private isIdeaOrTangent(text: string): boolean {
    return /^(?:فكرة|ملاحظة|مذكرة|idea:|note:|على فكرة|بالمناسبة)/i.test(text);
  }

  private detectHorizon(text: string): GoalHorizon {
    if (/(?:اليوم|بكرة|الأسبوع|اسبوع|this week|today|day)/i.test(text)) {
      return GoalHorizon.SHORT;
    }
    return GoalHorizon.LONG;
  }

  private matchGoalTitle(taskText: string, activeGoalTitles: string[]): string | null {
    const lowerTask = taskText.toLowerCase();
    for (const goalTitle of activeGoalTitles) {
      const words = goalTitle
        .toLowerCase()
        .split(/\s+/)
        .filter((w) => w.length >= 3);
      if (words.some((w) => lowerTask.includes(w))) {
        return goalTitle;
      }
    }
    return null;
  }
}
