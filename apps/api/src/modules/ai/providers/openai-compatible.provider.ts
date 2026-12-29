import {
  AiAuthError,
  AiModelError,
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
  audioTranscriptionUrl?: string;
  audioModel?: string;
}

function extensionForMime(mimeType: string): string {
  const clean = mimeType.split(';')[0]?.trim().toLowerCase() || 'audio/webm';
  if (clean.includes('mp4') || clean.includes('m4a')) return 'm4a';
  if (clean.includes('ogg')) return 'ogg';
  if (clean.includes('wav')) return 'wav';
  if (clean.includes('mpeg') || clean.includes('mp3')) return 'mp3';
  return 'webm';
}

export class OpenAiCompatibleProvider implements AiProviderAdapter {
  readonly name: string;

  constructor(private readonly getOptions: () => OpenAiCompatibleOptions) {
    this.name = getOptions().name;
  }

  isConfigured(): boolean {
    return Boolean(this.getOptions().apiKey.trim());
  }

  supportsAudioTranscription(): boolean {
    const opts = this.getOptions();
    return Boolean(opts.audioTranscriptionUrl && opts.audioModel);
  }

  async generateJson(
    request: AiStructuredRequest,
    apiKeyOverride?: string,
  ): Promise<string> {
    const opts = this.getOptions();
    const apiKey = (apiKeyOverride ?? opts.apiKey).trim();
    if (!apiKey) {
      throw new AiAuthError(opts.name, `${opts.name} API key is missing`);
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

    if (response.status === 401 || response.status === 403) {
      throw new AiAuthError(opts.name, `HTTP ${response.status}: ${await response.text()}`);
    }
    if (response.status === 429) {
      throw new AiRateLimitError(opts.name);
    }
    if (response.status === 404) {
      throw new AiModelError(opts.name, `HTTP 404: ${await response.text()}`);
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

  async transcribeAudioJson(
    audioBase64: string,
    mimeType: string,
    apiKeyOverride?: string,
  ): Promise<string> {
    const opts = this.getOptions();
    if (!opts.audioTranscriptionUrl || !opts.audioModel) {
      throw new AiModelError(
        opts.name,
        `${opts.name} does not support audio transcription`,
      );
    }

    const apiKey = (apiKeyOverride ?? opts.apiKey).trim();
    if (!apiKey) {
      throw new AiAuthError(opts.name, `${opts.name} API key is missing`);
    }

    const cleanMime = mimeType.split(';')[0]?.trim().toLowerCase() || 'audio/webm';
    const ext = extensionForMime(cleanMime);
    const bytes = Buffer.from(audioBase64, 'base64');
    const form = new FormData();
    form.append('file', new Blob([bytes], { type: cleanMime }), `voice.${ext}`);
    form.append('model', opts.audioModel);
    form.append('response_format', 'json');

    const response = await fetch(opts.audioTranscriptionUrl, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${apiKey}`,
        ...(opts.extraHeaders ?? {}),
      },
      signal: AbortSignal.timeout(30000),
      body: form,
    });

    if (response.status === 401 || response.status === 403) {
      throw new AiAuthError(opts.name, `HTTP ${response.status}: ${await response.text()}`);
    }
    if (response.status === 429) {
      throw new AiRateLimitError(opts.name);
    }
    if (response.status === 404) {
      throw new AiModelError(opts.name, `HTTP 404: ${await response.text()}`);
    }
    if (!response.ok) {
      throw new Error(
        `${opts.name} audio transcription error ${response.status}: ${await response.text()}`,
      );
    }

    const payload = (await response.json()) as { text?: string };
    const transcript = payload.text?.trim();
    if (!transcript) {
      throw new Error(`${opts.name} returned empty transcription`);
    }
    return JSON.stringify({ transcript });
  }

  async testKey(apiKey: string): Promise<{ ok: true; modelUsed: string }> {
    const opts = this.getOptions();
    await this.generateJson(
      {
        operation: 'refocus',
        systemPrompt: 'Return valid JSON only.',
        userPrompt: 'Reply with {"ok":true}',
        jsonSchemaHint: '{"ok":true}',
      },
      apiKey,
    );
    return { ok: true, modelUsed: opts.model };
  }
}
