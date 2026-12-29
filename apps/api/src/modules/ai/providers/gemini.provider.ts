import { Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import {
  AiAuthError,
  AiModelError,
  AiProviderAdapter,
  AiRateLimitError,
  AiStructuredRequest,
} from '../ai-provider.port';

const FALLBACK_GEMINI_MODELS = ['gemini-2.5-flash', 'gemini-2.5-flash-lite'] as const;

function normalizeAudioMimeType(rawMime: string): string {
  const base = rawMime.split(';')[0]?.trim().toLowerCase() || 'audio/webm';
  const supported = new Set([
    'audio/webm',
    'audio/mp4',
    'audio/m4a',
    'audio/ogg',
    'audio/mpeg',
    'audio/mp3',
    'audio/wav',
    'audio/aac',
    'audio/flac',
  ]);
  return supported.has(base) ? base : 'audio/webm';
}

function isModelUnavailableResponse(status: number, bodyText: string): boolean {
  if (status === 404) return true;
  if (status !== 400) return false;
  return /model|not found|not supported|deprecated|invalid model|audio|mime/i.test(
    bodyText,
  );
}

@Injectable()
export class GeminiProvider implements AiProviderAdapter {
  readonly name = 'gemini';

  constructor(private readonly configService: ConfigService) {}

  isConfigured(): boolean {
    return Boolean(this.configService.get<string>('GEMINI_API_KEY')?.trim());
  }

  supportsAudioTranscription(): boolean {
    return true;
  }

  async generateJson(
    request: AiStructuredRequest,
    apiKeyOverride?: string,
  ): Promise<string> {
    const res = await this.callGeminiWithFallback({
      systemInstruction: {
        parts: [{ text: `${request.systemPrompt}\nJSON shape:\n${request.jsonSchemaHint}` }],
      },
      contents: [{ role: 'user', parts: [{ text: request.userPrompt }] }],
      temperature: 0.2,
      apiKeyOverride,
    });
    return res.text;
  }

  async transcribeAudioJson(
    audioBase64: string,
    mimeType: string,
    apiKeyOverride?: string,
  ): Promise<string> {
    const cleanMime = normalizeAudioMimeType(mimeType);
    const res = await this.callGeminiWithFallback({
      contents: [
        {
          role: 'user',
          parts: [
            {
              text: 'Transcribe this voice note accurately in its original language (mostly Egyptian/Modern Standard Arabic, keeping any English tech terms as spoken). Return valid JSON: {"transcript":"..."} with no extra commentary.',
            },
            {
              inlineData: {
                mimeType: cleanMime,
                data: audioBase64,
              },
            },
          ],
        },
      ],
      temperature: 0.1,
      timeoutMs: 30000,
      apiKeyOverride,
    });
    return res.text;
  }

  async testKey(apiKey: string): Promise<{ ok: true; modelUsed: string }> {
    const res = await this.callGeminiWithFallback({
      contents: [{ role: 'user', parts: [{ text: 'Reply with {"ok":true}' }] }],
      temperature: 0,
      timeoutMs: 12000,
      apiKeyOverride: apiKey,
    });
    return { ok: true, modelUsed: res.modelUsed };
  }

  private getCandidateModels(): string[] {
    const configured = this.configService.get<string>('GEMINI_MODEL')?.trim();
    const list = [configured, ...FALLBACK_GEMINI_MODELS].filter(
      (m): m is string => Boolean(m),
    );
    return [...new Set(list)];
  }

  private async callGeminiWithFallback(options: {
    systemInstruction?: { parts: Array<{ text: string }> };
    contents: Array<{ role: string; parts: Array<Record<string, unknown>> }>;
    temperature: number;
    timeoutMs?: number;
    apiKeyOverride?: string;
  }): Promise<{ text: string; modelUsed: string }> {
    const apiKey = (
      options.apiKeyOverride ?? this.configService.get<string>('GEMINI_API_KEY')
    )?.trim();
    if (!apiKey) {
      throw new AiAuthError(this.name, 'GEMINI_API_KEY is missing');
    }

    const models = this.getCandidateModels();
    let lastError: Error | null = null;
    let sawRateLimit = false;
    let sawModelError = false;

    for (const model of models) {
      const url = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent?key=${encodeURIComponent(apiKey)}`;

      const response = await fetch(url, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        signal: AbortSignal.timeout(options.timeoutMs ?? 15000),
        body: JSON.stringify({
          ...(options.systemInstruction
            ? { systemInstruction: options.systemInstruction }
            : {}),
          contents: options.contents,
          generationConfig: {
            temperature: options.temperature,
            responseMimeType: 'application/json',
          },
        }),
      });

      if (response.status === 401 || response.status === 403) {
        const bodyText = await response.text();
        throw new AiAuthError(this.name, `HTTP ${response.status}: ${bodyText}`);
      }

      if (response.status === 429) {
        sawRateLimit = true;
        lastError = new AiRateLimitError(this.name, `Model ${model} rate-limited`);
        continue;
      }

      if (!response.ok) {
        const bodyText = await response.text();
        if (isModelUnavailableResponse(response.status, bodyText)) {
          sawModelError = true;
          lastError = new AiModelError(
            this.name,
            `Model ${model} failed (${response.status}): ${bodyText}`,
          );
          continue;
        }
        throw new Error(`Gemini error ${response.status}: ${bodyText}`);
      }

      const payload = (await response.json()) as {
        candidates?: Array<{ content?: { parts?: Array<{ text?: string }> } }>;
      };
      const text = payload.candidates?.[0]?.content?.parts?.[0]?.text;
      if (!text) {
        lastError = new Error(`Gemini model ${model} returned empty completion`);
        continue;
      }
      return { text, modelUsed: model };
    }

    if (sawRateLimit && !sawModelError) {
      throw lastError ?? new AiRateLimitError(this.name);
    }
    if (sawModelError && !sawRateLimit) {
      throw lastError ?? new AiModelError(this.name);
    }
    if (sawRateLimit) {
      throw lastError ?? new AiRateLimitError(this.name);
    }
    throw lastError ?? new Error('Gemini request failed across all candidate models');
  }
}
