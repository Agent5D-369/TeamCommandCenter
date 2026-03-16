# QuickLaunch Team Command Center

Phase: Email-First Core

Internal codename: `operator-inbox`

QuickLaunch Team Command Center is a governed execution-capture system for small teams and founder-led organizations. Phase 1 captures inbound Email and Telegram activity, converts it into `Interactions`, generates source-backed `Proposals`, routes them through the `Approval Inbox`, and only then writes approved changes into the `Vault`.

This scaffold establishes the product contract, local developer workflow, runtime boundaries, and a minimal UI/worker shell. It does not implement business logic yet.

## Product Principles

- Approval-first automation is non-negotiable.
- AI generates structured proposal patch sets only.
- Every proposed change must carry `Receipts` that point back to source evidence.
- The `Vault` is the durable product surface.
- Runtime providers must remain swappable behind interfaces.

## Monorepo Layout

```text
apps/
  web/       Next.js App Router UI and health endpoints
  worker/    Background process shell and worker health endpoints
packages/
  config/    Zod-validated environment parsing
  db/        Prisma schema package and persistence scaffolding
  shared/    Shared domain types, schemas, demo fixtures, and UI helpers
docs/
  adr/       Architecture decision records
```

## Local Setup

### Prerequisites

- Node.js 22+
- `pnpm` via Corepack
- Docker Desktop or Docker Engine
- WSL2 Ubuntu for day-to-day development

### First-time setup

```bash
cp .env.example .env
corepack enable
pnpm install
docker compose up -d postgres redis
pnpm db:generate
pnpm dev
```

### Local URLs

- Web UI: [http://localhost:3000](http://localhost:3000)
- Web health: [http://localhost:3000/api/healthz](http://localhost:3000/api/healthz)
- Worker health: [http://localhost:4000/healthz](http://localhost:4000/healthz)

## Demo Mode

`DEMO_MODE=true` enables clearly labeled local placeholder data so the UI can render without live integrations or seeded business records. This is for local development only and does not simulate provider side effects.

Relevant variables:

- `DEMO_MODE`
- `SEED_DEMO_MODE`
- `NEXT_PUBLIC_APP_VERSION`
- `NEXT_PUBLIC_RELEASE_CHANNEL`

## Developer Workflow

### Start all services

```bash
pnpm dev
```

### Run only the web app

```bash
pnpm dev:web
```

### Run only the worker

```bash
pnpm dev:worker
```

### Validate the workspace

```bash
pnpm lint
pnpm typecheck
pnpm test
```

## Current Scope

Implemented in this scaffold:

- monorepo structure
- central env parsing
- Prisma schema package
- local Docker Compose stack
- health endpoints
- dashboard shell
- demo mode fixtures
- architecture and operations docs

Intentionally not implemented yet:

- Email or Telegram provider logic
- Proposal generation
- Approval Inbox workflows
- Vault writes
- EventLog persistence
- tenant provisioning logic beyond documented seams

## Key Docs

- [ARCHITECTURE.md](./ARCHITECTURE.md)
- [DEPLOYMENT.md](./DEPLOYMENT.md)
- [TENANCY.md](./TENANCY.md)
- [MIGRATIONS.md](./MIGRATIONS.md)
- [OPERATIONS.md](./OPERATIONS.md)
- [SECURITY.md](./SECURITY.md)
- [EMAIL_INTAKE.md](./EMAIL_INTAKE.md)
