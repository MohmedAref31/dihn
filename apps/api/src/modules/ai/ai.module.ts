import { Module } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { TypeOrmModule } from '@nestjs/typeorm';
import { WorkspaceAiKeyEntity } from '../../database/entities/index';
import { AiKeysController } from './ai-keys.controller';
import { AiKeysService } from './ai-keys.service';
import { AI_PROVIDERS } from './ai-provider.port';
import { AiRouterService } from './ai-router.service';
import { DeterministicProvider } from './providers/deterministic.provider';
import { GeminiProvider } from './providers/gemini.provider';
import { OllamaProvider } from './providers/ollama.provider';
import { OpenAiCompatibleProvider } from './providers/openai-compatible.provider';

@Module({
  imports: [TypeOrmModule.forFeature([WorkspaceAiKeyEntity])],
  controllers: [AiKeysController],
  providers: [
    AiKeysService,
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
          audioTranscriptionUrl: 'https://api.groq.com/openai/v1/audio/transcriptions',
          audioModel: 'whisper-large-v3-turbo',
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
      inject: [AI_PROVIDERS, DeterministicProvider, ConfigService, AiKeysService],
      useFactory: (
        providers: [
          GeminiProvider,
          OpenAiCompatibleProvider,
          OpenAiCompatibleProvider,
          OllamaProvider,
        ],
        deterministic: DeterministicProvider,
        config: ConfigService,
        aiKeysService: AiKeysService,
      ) => new AiRouterService(providers, deterministic, config, aiKeysService),
    },
  ],
  exports: [AiRouterService, AiKeysService],
})
export class AiModule {}
