import { z } from 'zod';

export const AI_PROVIDERS = Symbol('AI_PROVIDERS');

export class AiRateLimitError extends Error {
  constructor(providerName: string, message = 'Rate limit exceeded') {
    super(`${providerName}: ${message}`);
    this.name = 'AiRateLimitError';
  }
}

export interface AiStructuredRequest {
  operation: 'triage' | 'unblock' | 'wrap_up' | 'refocus' | 'goal_next_step';
  systemPrompt: string;
  userPrompt: string;
  jsonSchemaHint: string;
}

export interface AiProviderAdapter {
  readonly name: string;
  isConfigured(): boolean;
  generateJson(request: AiStructuredRequest, apiKeyOverride?: string): Promise<string>;
  transcribeAudioJson?(
    audioBase64: string,
    mimeType: string,
    apiKeyOverride?: string,
  ): Promise<string>;
}

export interface AiRoutedResult<T> {
  data: T;
  providerUsed: string;
  fromCache: boolean;
}

export interface AiRouterPort {
  completeStructured<TOutput>(
    request: AiStructuredRequest,
    schema: z.ZodType<TOutput>,
    options?: {
      cacheKey?: string;
      fallbackInput?: unknown;
      workspaceId?: string;
    },
  ): Promise<AiRoutedResult<TOutput>>;
}
