# Modular Monolith With Scale-Ready Workspace Context (No Day-1 Auth)

We are building a single modular-monolith backend (NestJS + PostgreSQL + TypeORM) where every domain table carries `workspace_id` resolved through a `WorkspaceContextService` that returns a seeded default workspace UUID for v1, deferring authentication and multi-tenancy UI until public launch. This gives zero-friction Day-1 usage while allowing future JWT auth and tenant isolation by swapping only the context resolver rather than rewriting schemas or repositories.

- **Considered Options**: Local SQLite/JSON storage (rejected: requires full data migration to go live) and full Day-1 auth/multi-tenancy (rejected: adds signup friction before validating the core ADHD workflow).
- **Consequences**: All feature queries and mutations must scope by `workspaceId` from `WorkspaceContextService`, never assuming a single-row global table.
