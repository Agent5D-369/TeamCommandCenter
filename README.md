# QuickLaunch Team Command Center

Phase: Email-First Core  
Codename: `operator-inbox`

QuickLaunch Team Command Center is a governed execution-capture system for small teams and founder-led organizations. In v1, Email and Telegram intake become normalized `Interaction` records, the Proposal Engine generates source-backed `Proposal` patch sets, humans review them in the Approval Inbox, and only approved changes are written into the Vault.

## V1 Product Shape

- Email-first capture with Vault Inbox forwarding / CC / BCC as the primary implemented path
- Telegram DM, designated full-capture, and mention-only modes
- Proposal-first automation: AI proposes, humans approve
- Receipt-backed transparency on every proposed change
- Vault views for tasks, decisions, profiles, interactions, and search
- Shared-codebase, config-driven tenancy with feature flags and config versions

Not in v1:

- automatic outbound sending
- mailbox modification writes
- billing
- public self-serve onboarding
- live Meetings, Slack, WhatsApp, Microsoft 365, or OpenClaw portals

## Monorepo

```text
apps/
  web/        Next.js 15 App Router UI
  worker/     Background runner and health endpoint
packages/
  config/     Zod-validated env/runtime config
  db/         Prisma schema, repositories, services
  shared/     Shared domain schemas, intake/provider contracts
tests/
  smoke/      Playwright release-candidate smoke coverage
fixtures/
  email/      Vault Inbox and Gmail-readonly fixture data
  telegram/   Telegram portal fixture data
docs/adr/     Architecture decision records
```

## Prerequisites

- Node.js 22+
- `pnpm` via Corepack
- Docker Desktop or Docker Engine
- PostgreSQL and Redis via Docker Compose
- WSL2 Ubuntu for normal local development on Windows

## Local Setup

1. Copy environment defaults.

```bash
cp .env.example .env
```

2. Install dependencies.

```bash
corepack enable
pnpm install
```

3. Start infrastructure.

```bash
docker compose up -d postgres redis
```

4. Generate Prisma client, run migrations, and seed the demo tenant.

```bash
pnpm db:generate
pnpm db:migrate
pnpm db:seed
```

5. Start the web app and worker.

```bash
pnpm dev
```

## Local URLs

- Web: [http://localhost:3000](http://localhost:3000)
- Login: [http://localhost:3000/login](http://localhost:3000/login)
- Approval Inbox: [http://localhost:3000/approval-inbox?tenant=quicklaunch-demo&queue=Ops](http://localhost:3000/approval-inbox?tenant=quicklaunch-demo&queue=Ops)
- Fixture Demo: [http://localhost:3000/admin/demo?tenant=quicklaunch-demo](http://localhost:3000/admin/demo?tenant=quicklaunch-demo)
- Web health: [http://localhost:3000/api/healthz](http://localhost:3000/api/healthz)
- Readiness: [http://localhost:3000/api/readyz](http://localhost:3000/api/readyz)
- Worker health: [http://localhost:4000/healthz](http://localhost:4000/healthz)

## Demo Credentials

- Email: `admin@quicklaunch.demo`
- Password: `quicklaunch-demo`
- Tenant: `quicklaunch-demo`

## End-to-End Local Demo

Use either path below. Both drive the same fixture-backed governed flow.

### Browser path

1. Log in at `/login`.
2. Open `/admin/demo?tenant=quicklaunch-demo`.
3. Click `Run fixture bootstrap`.
4. Open the generated email interaction and Telegram interaction.
5. Open one generated proposal.
6. Approve it in Approval Inbox.
7. Verify the approved item appears in `/tasks` or `/decisions`.
8. Verify `/search` can find the approved record.

### Scripted path

```bash
pnpm demo:bootstrap
```

That command ingests one deterministic Vault Inbox email fixture and one deterministic Telegram fixture, then generates proposals if they do not already exist.

## Verification Commands

```bash
pnpm lint
pnpm typecheck
pnpm test
pnpm test:smoke
```

`pnpm test:smoke` expects:

- Docker services running
- migrations applied
- demo seed loaded
- web app available at `http://127.0.0.1:3000` unless `PLAYWRIGHT_BASE_URL` is set
- Playwright browsers installed

## Developer Workflow

Useful commands:

```bash
pnpm dev
pnpm dev:web
pnpm dev:worker
pnpm db:generate
pnpm db:migrate
pnpm db:seed
pnpm demo:bootstrap
pnpm mail:simulate
pnpm telegram:simulate
pnpm proposal:process-seeded
```

## What Is Real vs Mocked

Implemented and product-relevant now:

- Vault Inbox email ingestion with fixture/webhook-style payloads
- Telegram portal ingestion for DM, full-capture, and mention-only modes
- provider-agnostic Proposal Engine with mocked and OpenAI-compatible adapters
- Approval Inbox review, edit, reject, and clarification flows
- Vault writes for approved tasks, decisions, profiles, and draft replies
- search, telemetry, rollout controls, ops/admin flows

Simulated or mocked for local/demo use:

- Gmail OAuth read-only provider behavior
- OpenAI provider execution without live credentials
- future portal adapters
- outbound message sending

## Key Docs

- [ARCHITECTURE.md](./ARCHITECTURE.md)
- [EMAIL_INTAKE.md](./EMAIL_INTAKE.md)
- [DEPLOYMENT.md](./DEPLOYMENT.md)
- [MIGRATIONS.md](./MIGRATIONS.md)
- [TENANCY.md](./TENANCY.md)
- [OPERATIONS.md](./OPERATIONS.md)
- [SECURITY.md](./SECURITY.md)
- [RELEASE_NOTES.md](./RELEASE_NOTES.md)
