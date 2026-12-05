import { z } from 'zod';
import { GoalHorizon } from './enums';

export const ExtractedTaskSchema = z.object({
  title: z.string().trim().min(1).max(200),
  suggestedBucket: z.enum(['TODAY', 'LATER']),
  entryStep: z.string().trim().min(1).max(280),
  estimatedMinutes: z.number().int().min(1).max(240).default(5),
  dueAt: z.string().datetime({ offset: true }).nullable().optional(),
  matchedGoalTitle: z.string().trim().min(1).max(160).nullable().optional(),
});

export const ExtractedParkedCaptureSchema = z.object({
  title: z.string().trim().min(1).max(200),
});

export const ExtractedGoalSchema = z.object({
  title: z.string().trim().min(1).max(160),
  horizon: z.nativeEnum(GoalHorizon),
  targetAt: z.string().datetime({ offset: true }).nullable().optional(),
});

export const BrainDumpTriageSchema = z.object({
  summary: z.string().trim().min(1).max(300),
  tasks: z.array(ExtractedTaskSchema).max(12),
  parkedCaptures: z.array(ExtractedParkedCaptureSchema).max(12),
  newGoals: z.array(ExtractedGoalSchema).max(5),
});

export const UnblockSchema = z.object({
  entryStep: z.string().trim().min(1).max(280),
  estimatedMinutes: z.number().int().min(1).max(5).default(2),
});

export const WrapUpSchema = z.object({
  steps: z.array(z.string().trim().min(1).max(200)).length(3),
});

export const RefocusSchema = z.object({
  refocusMessage: z.string().trim().min(1).max(240),
});

export const GoalNextStepSchema = z.object({
  title: z.string().trim().min(1).max(200),
  entryStep: z.string().trim().min(1).max(280),
  estimatedMinutes: z.number().int().min(1).max(60).default(10),
});

export const VoiceTranscriptSchema = z.object({
  transcript: z.string().trim().min(1).max(4000),
});

export type BrainDumpTriageAiOutput = z.infer<typeof BrainDumpTriageSchema>;
export type UnblockAiOutput = z.infer<typeof UnblockSchema>;
export type WrapUpAiOutput = z.infer<typeof WrapUpSchema>;
export type RefocusAiOutput = z.infer<typeof RefocusSchema>;
export type GoalNextStepAiOutput = z.infer<typeof GoalNextStepSchema>;
export type VoiceTranscriptAiOutput = z.infer<typeof VoiceTranscriptSchema>;
