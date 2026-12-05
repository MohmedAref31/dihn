import {
  AiProviderName,
  VoiceTranscriptAiOutput,
  VoiceTranscriptSchema,
} from '@adhd-sec-brain/shared';
import { BadRequestException, Inject, Injectable, Logger, Optional } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { z } from 'zod';
import { AiKeysService } from './ai-keys.service';
import {
  AI_PROVIDERS,
  AiProviderAdapter,
  AiRateLimitError,
  AiRoutedResult,
  AiRouterPort,
  AiStructuredRequest,
} from './ai-provider.port';
import {
  DeterministicFallbackInput,
  DeterministicProvider,
} from './providers/deterministic.provider';

const CIRCUIT_BREAKER_COOLDOWN_MS = 60_000;
const MAX_CACHE_ENTRIES = 200;

@Injectable()
export class AiRouterService implements AiRouterPort {
  private readonly logger = new Logger(AiRouterService.name);
  private readonly cooldownUntil = new Map<string, number>();
  private readonly cache = new Map<string, { data: unknown; providerUsed: string }>();
  private readonly providerOrder: string[];

  constructor(
    @Inject(AI_PROVIDERS) private readonly providers: AiProviderAdapter[],
    private readonly deterministic: DeterministicProvider,
    @Optional() private readonly configOrOrder?: ConfigService | string,
    @Optional() private readonly aiKeysService?: AiKeysService,
  ) {
    const rawOrder =
      typeof configOrOrder === 'string'
        ? configOrOrder
        : configOrOrder?.get<string>('AI_PROVIDER_ORDER') ??
          'gemini,groq,openrouter,ollama,deterministic';
    this.providerOrder = rawOrder
      .split(',')
      .map((s) => s.trim().toLowerCase())
      .filter(Boolean);
  }

  async completeStructured<TOutput>(
    request: AiStructuredRequest,
    schema: z.ZodType<TOutput>,
    options?: {
      cacheKey?: string;
      fallbackInput?: unknown;
      workspaceId?: string;
    },
  ): Promise<AiRoutedResult<TOutput>> {
    if (options?.cacheKey && this.cache.has(options.cacheKey)) {
      const cached = this.cache.get(options.cacheKey)!;
      return {
        data: cached.data as TOutput,
        providerUsed: cached.providerUsed,
        fromCache: true,
      };
    }

    const byName = new Map(this.providers.map((p) => [p.name.toLowerCase(), p]));
    const userKeys =
      options?.workspaceId && this.aiKeysService
        ? await this.aiKeysService.getDecryptedKeys(options.workspaceId)
        : undefined;
    const scopeKey = options?.workspaceId ?? 'server';

    for (const providerName of this.providerOrder) {
      if (providerName === this.deterministic.name) break;

      const adapter = byName.get(providerName);
      if (!adapter) continue;

      const resolvedKey = this.resolveExecutionKey(
        adapter,
        userKeys,
        Boolean(options?.workspaceId),
      );
      if (resolvedKey === null) continue;

      const cooldownKey = `${scopeKey}:${adapter.name}`;
      if (this.isCoolingDown(cooldownKey)) continue;

      try {
        const parsed = await this.invokeWithRepair(
          adapter,
          request,
          schema,
          resolvedKey,
        );
        if (options?.cacheKey) {
          this.writeCache(options.cacheKey, { data: parsed, providerUsed: adapter.name });
        }
        return { data: parsed, providerUsed: adapter.name, fromCache: false };
      } catch (err) {
        if (err instanceof AiRateLimitError) {
          this.cooldownUntil.set(cooldownKey, Date.now() + CIRCUIT_BREAKER_COOLDOWN_MS);
          this.logger.warn(`Rate-limited by ${adapter.name}; cooling down 60s`);
        } else {
          this.logger.warn(
            `Provider ${adapter.name} failed (${err instanceof Error ? err.message : 'unknown'}); falling back`,
          );
        }
      }
    }

    const fallbackRaw = this.deterministic.generate(
      request.operation,
      (options?.fallbackInput as DeterministicFallbackInput | undefined) ?? {},
    );
    const parsedFallback = schema.parse(fallbackRaw);
    return {
      data: parsedFallback,
      providerUsed: this.deterministic.name,
      fromCache: false,
    };
  }

  async transcribeAudio(
    audioBase64: string,
    mimeType: string,
    workspaceId?: string,
  ): Promise<AiRoutedResult<VoiceTranscriptAiOutput>> {
    const byName = new Map(this.providers.map((p) => [p.name.toLowerCase(), p]));
    const userKeys =
      workspaceId && this.aiKeysService
        ? await this.aiKeysService.getDecryptedKeys(workspaceId)
        : undefined;
    const scopeKey = workspaceId ?? 'server';

    for (const providerName of this.providerOrder) {
      const adapter = byName.get(providerName);
      if (!adapter || !adapter.transcribeAudioJson) {
        continue;
      }

      const resolvedKey = this.resolveExecutionKey(
        adapter,
        userKeys,
        Boolean(workspaceId),
      );
      if (resolvedKey === null) continue;

      const cooldownKey = `${scopeKey}:${adapter.name}`;
      if (this.isCoolingDown(cooldownKey)) continue;

      try {
        const raw = await adapter.transcribeAudioJson(
          audioBase64,
          mimeType,
          resolvedKey,
        );
        const parsed = this.tryParseAndValidate(raw, VoiceTranscriptSchema);
        if (parsed.ok) {
          return { data: parsed.value, providerUsed: adapter.name, fromCache: false };
        }
        throw new Error(parsed.reason);
      } catch (err) {
        if (err instanceof AiRateLimitError) {
          this.cooldownUntil.set(cooldownKey, Date.now() + CIRCUIT_BREAKER_COOLDOWN_MS);
          this.logger.warn(`Rate-limited by ${adapter.name} during audio transcription`);
        } else {
          this.logger.warn(
            `Audio transcription via ${adapter.name} failed (${err instanceof Error ? err.message : 'unknown'})`,
          );
        }
      }
    }

    throw new BadRequestException(
      'تحويل الصوت يتطلب إضافة مفتاح Gemini في إعدادات مفاتيح الذكاء الاصطناعي.',
    );
  }

  private async invokeWithRepair<TOutput>(
    adapter: AiProviderAdapter,
    request: AiStructuredRequest,
    schema: z.ZodType<TOutput>,
    apiKeyOverride?: string,
  ): Promise<TOutput> {
    const firstRaw = await adapter.generateJson(request, apiKeyOverride);
    const firstTry = this.tryParseAndValidate(firstRaw, schema);
    if (firstTry.ok) {
      return firstTry.value;
    }

    const repairRaw = await adapter.generateJson(
      {
        ...request,
        userPrompt: `${request.userPrompt}\n\nPrevious output was invalid JSON/schema (${firstTry.reason}). Return ONLY valid JSON matching the exact schema.`,
      },
      apiKeyOverride,
    );
    const secondTry = this.tryParseAndValidate(repairRaw, schema);
    if (secondTry.ok) {
      return secondTry.value;
    }

    throw new Error(`Invalid structured output after repair: ${secondTry.reason}`);
  }

  /**
   * Returns:
   * - `string` (user BYOK key to override adapter config)
   * - `undefined` (use adapter's default server/env key)
   * - `null` (skip this adapter)
   */
  private resolveExecutionKey(
    adapter: AiProviderAdapter,
    userKeys: Partial<Record<AiProviderName, string>> | undefined,
    hasWorkspaceScope: boolean,
  ): string | undefined | null {
    const name = adapter.name.toLowerCase() as AiProviderName;
    const userKey = userKeys?.[name]?.trim();
    if (userKey) {
      return userKey;
    }

    const allowServerFallback =
      !hasWorkspaceScope ||
      (typeof this.configOrOrder !== 'string' &&
        this.configOrOrder?.get<string>('ALLOW_SERVER_AI_FALLBACK') === 'true');
    if (!allowServerFallback) {
      return null;
    }

    return adapter.isConfigured() ? undefined : null;
  }

  private tryParseAndValidate<TOutput>(
    rawText: string,
    schema: z.ZodType<TOutput>,
  ): { ok: true; value: TOutput } | { ok: false; reason: string } {
    try {
      const cleaned = rawText
        .trim()
        .replace(/^```json\s*/i, '')
        .replace(/^```\s*/i, '')
        .replace(/```$/i, '')
        .trim();
      const json = JSON.parse(cleaned) as unknown;
      const result = schema.safeParse(json);
      if (!result.success) {
        return { ok: false, reason: result.error.issues[0]?.message ?? 'zod_failed' };
      }
      return { ok: true, value: result.data };
    } catch (err) {
      return { ok: false, reason: err instanceof Error ? err.message : 'json_parse_error' };
    }
  }

  private isCoolingDown(name: string): boolean {
    const until = this.cooldownUntil.get(name);
    if (!until) return false;
    if (Date.now() >= until) {
      this.cooldownUntil.delete(name);
      return false;
    }
    return true;
  }

  private writeCache(key: string, entry: { data: unknown; providerUsed: string }): void {
    if (this.cache.size >= MAX_CACHE_ENTRIES) {
      const oldestKey = this.cache.keys().next().value;
      if (oldestKey) this.cache.delete(oldestKey);
    }
    this.cache.set(key, entry);
  }
}
