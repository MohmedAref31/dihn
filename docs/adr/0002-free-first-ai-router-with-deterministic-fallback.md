# Free-First Multi-Provider AI Router With Deterministic Fallback

All AI triage (`Brain Dump` sorting, `Stuck` micro-stepping, `Close 10%` wrap-up generation, and `Drifted` refocus) runs server-side behind a single `AiProviderPort` routed across `Gemini -> Groq -> OpenRouter (:free) -> Ollama -> Deterministic Arabic/EN Fallback` with strict Zod schema validation and rate-limit cooldowns. Because free-tier APIs enforce tight RPM/daily caps and variable latency, routing through an ordered fallback chain guarantees the capture and unblocking loops never fail or block the user even when offline or rate-limited.

- **Considered Options**: Direct single-provider Gemini SDK calls inside feature services (rejected: creates single-provider lock-in and breaks capture flows during `429` quota bursts) and client-side API calls (rejected: exposes `GEMINI_API_KEY` and breaks future SaaS scaling).
- **Consequences**: Every AI prompt must remain compact and strictly typed via shared Zod schemas in `packages/shared`, and the deterministic parser must stay up to date for both Arabic and English inputs.
