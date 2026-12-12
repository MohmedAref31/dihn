export interface AppEnvConfig {
  PORT: number;
  NODE_ENV: string;
  DATABASE_URL: string;
  AI_PROVIDER_ORDER: string;
  GEMINI_API_KEY: string;
  GEMINI_MODEL: string;
  GROQ_API_KEY: string;
  GROQ_MODEL: string;
  OPENROUTER_API_KEY: string;
  OPENROUTER_MODEL: string;
  OLLAMA_BASE_URL: string;
  OLLAMA_MODEL: string;
  FRONTEND_URL: string;
  EXTENSION_IDS: string;
  JWT_SECRET: string;
  ENCRYPTION_KEY: string;
  ALLOW_SERVER_AI_FALLBACK: string;
  DATABASE_SSL: string;
  RUN_MIGRATIONS: string;
}

export function validateEnv(raw: Record<string, unknown>): AppEnvConfig {
  const port = Number(raw.PORT ?? 3001);
  if (!Number.isFinite(port) || port <= 0) {
    throw new Error('PORT must be a positive number');
  }

  return {
    PORT: port,
    NODE_ENV: String(raw.NODE_ENV ?? 'development'),
    DATABASE_URL: String(
      raw.DATABASE_URL ?? 'postgresql://dihn:dihn_dev_password@127.0.0.1:5435/dihn',
    ),
    AI_PROVIDER_ORDER: String(
      raw.AI_PROVIDER_ORDER ?? 'gemini,groq,openrouter,ollama,deterministic',
    ),
    GEMINI_API_KEY: String(raw.GEMINI_API_KEY ?? ''),
    GEMINI_MODEL: String(raw.GEMINI_MODEL ?? 'gemini-3.5-flash-lite'),
    GROQ_API_KEY: String(raw.GROQ_API_KEY ?? ''),
    GROQ_MODEL: String(raw.GROQ_MODEL ?? 'llama-3.3-70b-versatile'),
    OPENROUTER_API_KEY: String(raw.OPENROUTER_API_KEY ?? ''),
    OPENROUTER_MODEL: String(raw.OPENROUTER_MODEL ?? 'openrouter/free'),
    OLLAMA_BASE_URL: String(raw.OLLAMA_BASE_URL ?? 'http://localhost:11434'),
    OLLAMA_MODEL: String(raw.OLLAMA_MODEL ?? 'qwen2.5:7b'),
    FRONTEND_URL: String(raw.FRONTEND_URL ?? ''),
    EXTENSION_IDS: String(raw.EXTENSION_IDS ?? ''),
    JWT_SECRET: String(raw.JWT_SECRET ?? 'dihn-dev-jwt-secret-change-in-prod'),
    ENCRYPTION_KEY: String(
      raw.ENCRYPTION_KEY ?? 'dihn-dev-encryption-key-change-in-prod',
    ),
    ALLOW_SERVER_AI_FALLBACK: String(raw.ALLOW_SERVER_AI_FALLBACK ?? ''),
    DATABASE_SSL: String(raw.DATABASE_SSL ?? ''),
    RUN_MIGRATIONS: String(raw.RUN_MIGRATIONS ?? ''),
  };
}
