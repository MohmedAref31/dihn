import { ConfigService } from '@nestjs/config';
import { AiAuthError } from '../ai-provider.port';
import { GeminiProvider } from './gemini.provider';

describe('GeminiProvider model fallback & auth handling', () => {
  const originalFetch = global.fetch;

  afterEach(() => {
    global.fetch = originalFetch;
    jest.restoreAllMocks();
  });

  function makeProvider(configuredModel = 'gemini-3.5-flash-lite') {
    const config = {
      get: (key: string) =>
        key === 'GEMINI_MODEL' ? configuredModel : undefined,
    } as unknown as ConfigService;
    return new GeminiProvider(config);
  }

  it('falls back from unavailable primary model (404) to gemini-2.5-flash for audio', async () => {
    const fetchMock = jest
      .fn()
      .mockResolvedValueOnce(
        new Response('model not found', { status: 404 }),
      )
      .mockResolvedValueOnce(
        new Response(
          JSON.stringify({
            candidates: [
              { content: { parts: [{ text: '{"transcript":"اختبار الصوت"}' }] } },
            ],
          }),
          { status: 200 },
        ),
      );
    global.fetch = fetchMock as unknown as typeof fetch;

    const provider = makeProvider('gemini-3.5-flash-lite');
    const out = await provider.transcribeAudioJson(
      'aGVsbG8=',
      'audio/webm;codecs=opus',
      'user-key',
    );

    expect(JSON.parse(out)).toEqual({ transcript: 'اختبار الصوت' });
    expect(fetchMock).toHaveBeenCalledTimes(2);
    expect(String(fetchMock.mock.calls[1][0])).toContain('gemini-2.5-flash');
  });

  it('stops immediately on 401 without trying fallback models', async () => {
    const fetchMock = jest
      .fn()
      .mockResolvedValue(new Response('API key invalid', { status: 401 }));
    global.fetch = fetchMock as unknown as typeof fetch;

    const provider = makeProvider('gemini-3.5-flash-lite');
    await expect(
      provider.transcribeAudioJson('aGVsbG8=', 'audio/webm', 'bad-key'),
    ).rejects.toThrow(AiAuthError);
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });
});
