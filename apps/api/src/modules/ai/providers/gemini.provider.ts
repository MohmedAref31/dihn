import { BadRequestException, Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import {
  AiProviderAdapter,
  AiRateLimitError,
  AiStructuredRequest,
} from '../ai-provider.port';

@Injectable()
export class GeminiProvider implements AiProviderAdapter {
  readonly name = 'gemini';

  constructor(private readonly configService: ConfigService) {}

  isConfigured(): boolean {
    return Boolean(this.configService.get<string>('GEMINI_API_KEY')?.trim());
  }

  async generateJson(request: AiStructuredRequest): Promise<string> {
    return this.callGemini({
      systemInstruction: {
        parts: [{ text: `${request.systemPrompt}\nJSON shape:\n${request.jsonSchemaHint}` }],
      },
      contents: [{ role: 'user', parts: [{ text: request.userPrompt }] }],
      temperature: 0.2,
    });
  }

  async transcribeAudio(audioBase64: string, mimeType: string): Promise<string> {
    if (!this.isConfigured()) {
      throw new BadRequestException(
        'مفتاح GEMINI_API_KEY غير مضاف في ملف .env لتشغيل تحويل الصوت.',
      );
    }

    const raw = await this.callGemini({
      contents: [
        {
          role: 'user',
          parts: [
            {
              text: 'Transcribe this voice note accurately in its original language (mostly Egyptian/Modern Standard Arabic, keeping any English tech terms as spoken). Return valid JSON: {"transcript":"..."} with no extra commentary.',
            },
            {
              inlineData: {
                mimeType,
                data: audioBase64,
              },
            },
          ],
        },
      ],
      temperature: 0.1,
      timeoutMs: 30000,
    });

    const cleaned = raw
      .trim()
      .replace(/^```json\s*/i, '')
      .replace(/^```\s*/i, '')
      .replace(/```$/i, '')
      .trim();

    try {
      const parsed = JSON.parse(cleaned) as { transcript?: unknown };
      if (typeof parsed.transcript === 'string' && parsed.transcript.trim()) {
        return parsed.transcript.trim();
      }
    } catch {
      if (cleaned) return cleaned;
    }

    throw new BadRequestException('لم يُلتقط كلام واضح في التسجيل.');
  }

  private async callGemini(options: {
    systemInstruction?: { parts: Array<{ text: string }> };
    contents: Array<{ role: string; parts: Array<Record<string, unknown>> }>;
    temperature: number;
    timeoutMs?: number;
  }): Promise<string> {
    const apiKey = this.configService.get<string>('GEMINI_API_KEY')?.trim();
    if (!apiKey) {
      throw new Error('GEMINI_API_KEY is missing');
    }

    const model = this.configService.get<string>('GEMINI_MODEL') || 'gemini-3.5-flash-lite';
    const url = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent?key=${encodeURIComponent(apiKey)}`;

    const response = await fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      signal: AbortSignal.timeout(options.timeoutMs ?? 15000),
      body: JSON.stringify({
        ...(options.systemInstruction ? { systemInstruction: options.systemInstruction } : {}),
        contents: options.contents,
        generationConfig: {
          temperature: options.temperature,
          responseMimeType: 'application/json',
        },
      }),
    });

    if (response.status === 429) {
      throw new AiRateLimitError(this.name);
    }
    if (!response.ok) {
      throw new Error(`Gemini error ${response.status}: ${await response.text()}`);
    }

    const payload = (await response.json()) as {
      candidates?: Array<{ content?: { parts?: Array<{ text?: string }> } }>;
    };
    const text = payload.candidates?.[0]?.content?.parts?.[0]?.text;
    if (!text) {
      throw new Error('Gemini returned empty completion');
    }
    return text;
  }
}
