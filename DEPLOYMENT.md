# Deployment

## Local Development

Local development targets Docker Compose plus workspace processes.

Components:

- `postgres` for primary relational storage
- `redis` for background coordination
- `web` for the Next.js app
- `worker` for background process execution

Recommended flow:

1. Copy `.env.example` to `.env`.
2. Start dependencies with `docker compose up -d postgres redis`.
3. Install dependencies with `pnpm install`.
4. Generate Prisma client with `pnpm db:generate`.
5. Run `pnpm dev`.

Local execution is intended to happen from WSL2 Ubuntu even if files are also accessible from Windows.

## Shared QuickLaunch-managed Deployment

The initial production path is a shared codebase with config-driven tenants operated by QuickLaunch.

Recommended v1 shape:

- Ubuntu VPS for staging and production
- containerized `web` and `worker` services
- managed or self-hosted PostgreSQL
- managed or self-hosted Redis
- release channels for `alpha` and `stable`
- migrations applied through controlled release workflows

Operational expectations:

- one deployment artifact per release
- tenant-level configuration data separated from code
- secrets managed outside git
- app version visible in the UI
- feature flags and config versioning enabled from the start

## Future Isolated Per-client Deployment Path

The future premium path is isolated deployment per client without changing business logic or forking schema definitions.

That path should preserve:

- the same monorepo and packages
- the same migration stream
- the same tenant-scoped data model
- environment-based infrastructure differences only

Expected variations for isolated deployments:

- dedicated VPS or equivalent host
- dedicated database and Redis instances
- isolated secrets and retention policies
- tenant-specific mailbox and portal configuration

This path is intentionally supported by architecture, not implemented as bespoke deployment automation in v1.
