import { AiStructuredRequest } from './ai-provider.port';

export const AiPrompts = {
  triage(
    rawText: string,
    activeGoalTitles: string[],
    activeFocusCount = 0,
  ): AiStructuredRequest {
    const goalsList =
      activeGoalTitles.length > 0
        ? `Active Goals: ${activeGoalTitles.join(' | ')}`
        : 'Active Goals: none';
    const remainingSlots = Math.max(0, 3 - activeFocusCount);

    return {
      operation: 'triage',
      systemPrompt:
        'You are an Arabic-first ADHD executive function assistant. Reply in natural Arabic, keeping English tech terms (like PR, API, Docker) untouched inside Arabic sentences. Split messy dumps into actionable tasks (with concrete 2-min physical entryStep), lightweight non-actionable ideas/distractions (parkedCaptures), and life goals (SHORT: day/week, LONG: multi-week). Match tasks to active goals when relevant.',
      userPrompt: `${goalsList}\nRemaining Focus Cap slots for Today: ${remainingSlots} of 3\n\nBrain Dump:\n${rawText}`,
      jsonSchemaHint:
        '{"summary":"string","tasks":[{"title":"string","suggestedBucket":"TODAY|LATER","entryStep":"string","estimatedMinutes":5,"dueAt":null,"matchedGoalTitle":null}],"parkedCaptures":[{"title":"string"}],"newGoals":[{"title":"string","horizon":"SHORT|LONG","targetAt":null}]}',
    };
  },

  unblock(taskTitle: string, currentEntryStep: string): AiStructuredRequest {
    return {
      operation: 'unblock',
      systemPrompt:
        'You break ADHD activation paralysis. Return ONE tiny physical action taking under 2 minutes in natural Arabic (keeping tech terms in English). Make it noticeably smaller and easier than the previous step.',
      userPrompt: `Task: ${taskTitle}\nCurrent step (user is stuck): ${currentEntryStep}`,
      jsonSchemaHint: '{"entryStep":"string","estimatedMinutes":2}',
    };
  },

  wrapUp(taskTitle: string): AiStructuredRequest {
    return {
      operation: 'wrap_up',
      systemPrompt:
        'Generate exactly 3 rapid, concrete Arabic wrap-up checkboxes (keep English tech terms untouched) to close the final 10% of this task without perfectionism.',
      userPrompt: `Task: ${taskTitle}`,
      jsonSchemaHint: '{"steps":["step 1","step 2","step 3"]}',
    };
  },

  refocus(nowTaskTitle: string, distractionText?: string): AiStructuredRequest {
    return {
      operation: 'refocus',
      systemPrompt:
        'Write ONE gentle, zero-shame Arabic sentence pulling the user back to their single Now Task.',
      userPrompt: `Now Task: ${nowTaskTitle}\nDistraction parked: ${distractionText || 'none'}`,
      jsonSchemaHint: '{"refocusMessage":"string"}',
    };
  },

  goalNextStep(goalTitle: string, horizon: string, recentTasks: string[]): AiStructuredRequest {
    return {
      operation: 'goal_next_step',
      systemPrompt:
        'Suggest ONE concrete, bite-sized next Task (10-25 min) and its 2-min Entry Step in natural Arabic (preserving English tech terms) to advance this Goal without overwhelm.',
      userPrompt: `Goal (${horizon}): ${goalTitle}\nRecent completed/open steps: ${recentTasks.join(' | ') || 'none'}`,
      jsonSchemaHint: '{"title":"string","entryStep":"string","estimatedMinutes":10}',
    };
  },
};
