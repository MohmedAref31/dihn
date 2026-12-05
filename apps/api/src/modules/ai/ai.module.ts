import { Module } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { AI_PROVIDERS } from './ai-provider.port';
import { AiRouterService } from './ai-router.service';
import { DeterministicProvider } from './providers/deterministic.provider';
import { GeminiProvider } from './providers/gemini.provider';
import { OllamaProvider } from './providers/ollama.provider';
import { OpenAiCompatibleProvider } from './providers/openai-compatible.provider';

@Module({
  providers: [
    DeterministicProvider,
    GeminiProvider,
    OllamaProvider,
    {
      provide: 'GROQ_PROVIDER',
      inject: [ConfigService],
      useFactory: (config: ConfigService) =>
        new OpenAiCompatibleProvider(() => ({
          name: 'groq',
          endpointUrl: 'https://api.groq.com/openai/v1/chat/completions',
          apiKey: config.get<string>('GROQ_API_KEY') ?? '',
          model: config.get<string>('GROQ_MODEL') || 'llama-3.3-70b-versatile',
        })),
    },
    {
      provide: 'OPENROUTER_PROVIDER',
      inject: [ConfigService],
      useFactory: (config: ConfigService) =>
        new OpenAiCompatibleProvider(() => ({
          name: 'openrouter',
          endpointUrl: 'https://openrouter.ai/api/v1/chat/completions',
          apiKey: config.get<string>('OPENROUTER_API_KEY') ?? '',
          model: config.get<string>('OPENROUTER_MODEL') || 'openrouter/free',
          extraHeaders: { 'X-Title': 'Dihn ADHD Second Brain' },
        })),
    },
    {
      provide: AI_PROVIDERS,
      inject: [
        GeminiProvider,
        'GROQ_PROVIDER',
        'OPENROUTER_PROVIDER',
        OllamaProvider,
      ],
      useFactory: (
        gemini: GeminiProvider,
        groq: OpenAiCompatibleProvider,
        openrouter: OpenAiCompatibleProvider,
        ollama: OllamaProvider,
      ) => [gemini, groq, openrouter, ollama],
    },
    {
      provide: AiRouterService,
      inject: [AI_PROVIDERS, DeterministicProvider, ConfigService],
      useFactory: (
        providers: [
          GeminiProvider,
          OpenAiCompatibleProvider,
          OpenAiCompatibleProvider,
          OllamaProvider,
        ],
        deterministic: DeterministicProvider,
        config: ConfigService,
      ) => new AiRouterService(providers, deterministic, config),
    },
  ],
  exports: [AiRouterService, GeminiProvider],
})
export class AiModule {}
