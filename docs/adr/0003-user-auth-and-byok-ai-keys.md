# ADR-0003: Multi-User Authentication (JWT) and Encrypted BYOK AI Keys

- **Status:** Accepted
- **Date:** 2026-12-05

## Context

Dihn (`ذِهن`) targets a 100% free hosting topology with the Next.js frontend on Vercel (`*.vercel.app`) and the NestJS API on Render (`*.onrender.com`) backed by Neon PostgreSQL. Previously, the application used a single shared `DEFAULT_WORKSPACE_ID` and a global `PasscodeGuard`, which prevented multiple users from having isolated workspaces and forced all AI calls onto the server owner's free API quotas.

## Decision

1. **Email + Password with HS256 JWT Bearer Auth (`1:1 User → Workspace`):**
   - Users register and log in using email and password (`scrypt` salted hashes stored in `users`).
   - Registration atomically provisions a dedicated `Workspace` (`1:1`) in the same database transaction.
   - `POST /auth/login` and `POST /auth/register` return a 30-day HS256 JWT signed with `JWT_SECRET`. The frontend sends it via `Authorization: Bearer <token>` instead of third-party cookies so cross-origin requests between Vercel and Render work reliably on Safari and mobile browsers without custom shared domains.
   - `JwtAuthGuard` replaces `PasscodeGuard` globally, leaving only `/health`, `/auth/login`, `/auth/register`, and `OPTIONS` public, and deriving `workspaceId` strictly from the verified token claims.

2. **Per-User Encrypted BYOK AI Keys (`AES-256-GCM`):**
   - Each user optionally stores their own API keys (`gemini`, `groq`, `openrouter`) in `workspace_ai_keys`, encrypted at rest with `AES-256-GCM` (`ENCRYPTION_KEY`) and exposed to the UI only as masked hints (`keyHint`, e.g., `••••9f2a`).
   - `AiRouterService` resolves the user's decrypted keys by `workspaceId`, scoping 429 cooldowns per `(workspaceId, provider)`.
   - When a user has not configured a key, requests fall back to the free deterministic engine (`ALLOW_SERVER_AI_FALLBACK` is disabled in production), keeping server API quotas protected.

## Consequences

- Every Workspace's **Tasks**, **Goals**, **Brain Dumps**, **Focus Sessions**, **Save Points**, and **AI keys** are strictly isolated by authenticated `workspaceId`.
- Rotating `ENCRYPTION_KEY` requires users to re-save their API keys; rotating `JWT_SECRET` invalidates active sessions cleanly.
- Cross-provider AI routing (`AiRouterService`) remains backward-compatible for unit tests and local single-developer mode via `ALLOW_SERVER_AI_FALLBACK=true`.
