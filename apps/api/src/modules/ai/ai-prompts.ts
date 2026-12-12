import { CoachingTone } from '@adhd-sec-brain/shared';
import { AiStructuredRequest } from './ai-provider.port';

function getToneDirective(tone: CoachingTone): string {
  switch (tone) {
    case CoachingTone.DIRECT:
      return 'Tone: energetic, direct, action-first Arabic with zero fluff.';
    case CoachingTone.CALM:
      return 'Tone: ultra-calm, brief, factual Arabic with minimal emotional phrasing.';
    case CoachingTone.WARM:
    default:
      return 'Tone: warm, compassionate, zero-shame encouraging Arabic.';
  }
}

export const AiPrompts = {
  triage(
    rawText: string,
    activeGoalTitles: string[],
    activeFocusCount = 0,
    maxTodayCap = 3,
    coachingTone: CoachingTone = CoachingTone.WARM,
  ): AiStructuredRequest {
    const goalsList =
      activeGoalTitles.length > 0
        ? `Active Goals: ${activeGoalTitles.join(' | ')}`
        : 'Active Goals: none';
    const remainingSlots = Math.max(0, maxTodayCap - activeFocusCount);

    return {
      operation: 'triage',
      systemPrompt: `You are an Arabic-first ADHD executive function assistant. Reply in natural Arabic, keeping English tech terms (like PR, API, Docker) untouched inside Arabic sentences. ${getToneDirective(coachingTone)} Split messy dumps into actionable tasks (with concrete 2-min physical entryStep and energyCost LOW|MEDIUM|HIGH), lightweight non-actionable ideas/notes/links/distractions (parkedCaptures with optional body, kind IDEA|NOTE|LINK|DISTRACTION, up to 3 concise tags, and matchedGoalTitle), and life goals (SHORT: day/week, LONG: multi-week). Match tasks and notes to active goals when relevant.`,
      userPrompt: `${goalsList}\nRemaining Focus Cap slots for Today: ${remainingSlots} of ${maxTodayCap}\n\nBrain Dump:\n${rawText}`,
      jsonSchemaHint:
        '{"summary":"string","tasks":[{"title":"string","suggestedBucket":"TODAY|LATER","entryStep":"string","estimatedMinutes":5,"energyCost":"LOW|MEDIUM|HIGH","dueAt":null,"matchedGoalTitle":null}],"parkedCaptures":[{"title":"string","body":null,"kind":"IDEA|NOTE|LINK|DISTRACTION","tags":[],"matchedGoalTitle":null}],"newGoals":[{"title":"string","horizon":"SHORT|LONG","targetAt":null}]}',
    };
  },

  unblock(
    taskTitle: string,
    currentEntryStep: string,
    coachingTone: CoachingTone = CoachingTone.WARM,
  ): AiStructuredRequest {
    return {
      operation: 'unblock',
      systemPrompt: `You break ADHD activation paralysis. ${getToneDirective(coachingTone)} Return ONE tiny physical action taking under 2 minutes in natural Arabic (keeping tech terms in English). Make it noticeably smaller and easier than the previous step.`,
      userPrompt: `Task: ${taskTitle}\nCurrent step (user is stuck): ${currentEntryStep}`,
      jsonSchemaHint: '{"entryStep":"string","estimatedMinutes":2}',
    };
  },

  wrapUp(
    taskTitle: string,
    coachingTone: CoachingTone = CoachingTone.WARM,
  ): AiStructuredRequest {
    return {
      operation: 'wrap_up',
      systemPrompt: `${getToneDirective(coachingTone)} Generate exactly 3 rapid, concrete Arabic wrap-up checkboxes (keep English tech terms untouched) to close the final 10% of this task without perfectionism.`,
      userPrompt: `Task: ${taskTitle}`,
      jsonSchemaHint: '{"steps":["step 1","step 2","step 3"]}',
    };
  },

  refocus(
    nowTaskTitle: string,
    distractionText?: string,
    coachingTone: CoachingTone = CoachingTone.WARM,
  ): AiStructuredRequest {
    return {
      operation: 'refocus',
      systemPrompt: `${getToneDirective(coachingTone)} Write ONE gentle, zero-shame Arabic sentence pulling the user back to their single Now Task.`,
      userPrompt: `Now Task: ${nowTaskTitle}\nDistraction parked: ${distractionText || 'none'}`,
      jsonSchemaHint: '{"refocusMessage":"string"}',
    };
  },

  goalNextStep(
    goalTitle: string,
    horizon: string,
    recentTasks: string[],
    coachingTone: CoachingTone = CoachingTone.WARM,
  ): AiStructuredRequest {
    return {
      operation: 'goal_next_step',
      systemPrompt: `${getToneDirective(coachingTone)} Suggest ONE concrete, bite-sized next Task (10-25 min, energyCost LOW|MEDIUM|HIGH) and its 2-min Entry Step in natural Arabic (preserving English tech terms) to advance this Goal without overwhelm.`,
      userPrompt: `Goal (${horizon}): ${goalTitle}\nRecent completed/open steps: ${recentTasks.join(' | ') || 'none'}`,
      jsonSchemaHint:
        '{"title":"string","entryStep":"string","estimatedMinutes":10,"energyCost":"LOW|MEDIUM|HIGH"}',
    };
  },
};
