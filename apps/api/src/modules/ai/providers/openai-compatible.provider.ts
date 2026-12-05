import {
  AiProviderAdapter,
  AiRateLimitError,
  AiStructuredRequest,
} from '../ai-provider.port';

export interface OpenAiCompatibleOptions {
  name: string;
  endpointUrl: string;
  apiKey: string;
  model: string;
  extraHeaders?: Record<string, string>;
}

export class OpenAiCompatibleProvider implements AiProviderAdapter {
  readonly name: string;

  constructor(private readonly getOptions: () => OpenAiCompatibleOptions) {
    this.name = getOptions().name;
  }

  isConfigured(): boolean {
    return Boolean(this.getOptions().apiKey.trim());
  }

  async generateJson(
    request: AiStructuredRequest,
    apiKeyOverride?: string,
  ): Promise<string> {
    const opts = this.getOptions();
    const apiKey = (apiKeyOverride ?? opts.apiKey).trim();
    if (!apiKey) {
      throw new Error(`${opts.name} API key is missing`);
    }

    const response = await fetch(opts.endpointUrl, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${apiKey}`,
        ...(opts.extraHeaders ?? {}),
      },
      signal: AbortSignal.timeout(15000),
      body: JSON.stringify({
        model: opts.model,
        temperature: 0.2,
        response_format: { type: 'json_object' },
        messages: [
          {
            role: 'system',
            content: `${request.systemPrompt}\nReturn valid JSON matching:\n${request.jsonSchemaHint}`,
          },
          { role: 'user', content: request.userPrompt },
        ],
      }),
    });

    if (response.status === 429) {
      throw new AiRateLimitError(opts.name);
    }
    if (!response.ok) {
      throw new Error(`${opts.name} error ${response.status}: ${await response.text()}`);
    }

    const payload = (await response.json()) as {
      choices?: Array<{ message?: { content?: string } }>;
    };
    const text = payload.choices?.[0]?.message?.content;
    if (!text) {
      throw new Error(`${opts.name} returned empty completion`);
    }
    return text;
  }
}
