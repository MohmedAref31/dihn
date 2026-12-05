import { Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { AiProviderAdapter, AiStructuredRequest } from '../ai-provider.port';

@Injectable()
export class OllamaProvider implements AiProviderAdapter {
  readonly name = 'ollama';

  constructor(private readonly configService: ConfigService) {}

  isConfigured(): boolean {
    return Boolean(this.configService.get<string>('OLLAMA_BASE_URL')?.trim());
  }

  async generateJson(request: AiStructuredRequest): Promise<string> {
    const baseUrl =
      this.configService.get<string>('OLLAMA_BASE_URL')?.trim() ||
      'http://localhost:11434';
    const model = this.configService.get<string>('OLLAMA_MODEL') || 'qwen2.5:7b';

    const response = await fetch(`${baseUrl.replace(/\/$/, '')}/api/chat`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      signal: AbortSignal.timeout(15000),
      body: JSON.stringify({
        model,
        stream: false,
        format: 'json',
        messages: [
          {
            role: 'system',
            content: `${request.systemPrompt}\nJSON shape:\n${request.jsonSchemaHint}`,
          },
          { role: 'user', content: request.userPrompt },
        ],
      }),
    });

    if (!response.ok) {
      throw new Error(`Ollama error ${response.status}`);
    }

    const payload = (await response.json()) as { message?: { content?: string } };
    const text = payload.message?.content;
    if (!text) {
      throw new Error('Ollama returned empty completion');
    }
    return text;
  }
}
