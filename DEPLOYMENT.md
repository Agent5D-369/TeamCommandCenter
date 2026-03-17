# Deployment

## Production assumptions

- Ubuntu VPS is the default staging and production host for v1.
- Docker Engine plus the Docker Compose plugin are the standard runtime.
- One shared codebase is deployed across tenants; tenant variance lives in config, mailbox routing, templates, queue scopes, feature flags, and config versions.
- No Kubernetes, Terraform, or bespoke client-specific deploy logic is introduced in v1.

## Runtime topology

Production and staging use the same four core services:

- `postgres` for the system of record
- `redis` for queue coordination and transient background state
- `web` for the Next.js operator app and APIs
- `worker` for background proposal and processing jobs

`docker-compose.prod.yml` adds a one-shot `migrate` step so schema rollout happens before `web` and `worker` start.

Health endpoints:

- web: `/api/healthz` and `/api/readyz`
- worker: `/healthz` and `/readyz`

## Local dev in WSL2

Recommended local workflow:

1. Open the repo from WSL2 Ubuntu.
2. Copy [.env.example](D:\_Projects\operator-inbox\.env.example) to `.env`.
3. Start dependencies:
   `docker compose up -d postgres redis`
4. Install dependencies:
   `pnpm install`
5. Generate Prisma client:
   `pnpm db:generate`
6. Start app and worker:
   `pnpm dev`
7. Verify health:
   `http://localhost:3000/api/healthz`
   `http://localhost:4000/healthz`

## Push to GitHub

Standard shared-codebase flow:

1. Work on a feature branch.
2. Run local checks:
   `pnpm lint`
   `pnpm typecheck`
   `pnpm test`
3. Open a PR against `main`.
4. Merge only after deployment notes and migration impact are understood.

## Staging deployment

Assumptions:

- host path: `/srv/operator-inbox`
- branch: `main`
- env file: `.env.production` with staging values

Staging workflow:

1. Provision Ubuntu with Docker Engine and the Compose plugin.
2. Clone the repo to `/srv/operator-inbox`.
3. Copy [.env.production.example](D:\_Projects\operator-inbox\.env.production.example) to `.env.production` and fill real secrets.
4. Run:
   `bash scripts/deploy-vps.sh`
5. Verify:
   `curl http://127.0.0.1:3000/api/healthz`
   `curl http://127.0.0.1:4000/healthz`
6. Run post-deploy checks from [MIGRATIONS.md](D:\_Projects\operator-inbox\MIGRATIONS.md).

## Production deployment

Production uses the same flow as staging, with stable release-channel env values and stricter change control.

Recommended sequence:

1. Confirm release notes, migration impact, and feature-flag posture.
2. Back up PostgreSQL before deploy.
3. On the server:
   `bash scripts/deploy-vps.sh`
4. Verify health endpoints and the admin rollout view.
5. Confirm app version and release channel in the UI.
6. Confirm no tenant config drift before enabling new flags.

## Shared QuickLaunch-managed rollout

The first-class v1 deployment model is a shared QuickLaunch-managed install:

- one deploy artifact per release
- one migration stream for all tenants
- release channels `alpha` and `stable`
- tenant-level feature flags and config versions for safer rollout
- no bespoke schema forks

QuickLaunch-managed rollout pattern:

1. Deploy code once.
2. Apply schema migration once.
3. Verify platform health.
4. Roll tenant config versions and flags in controlled batches.
5. Watch observability, dead-letter, and proposal telemetry before widening rollout.

## Future isolated per-client deployment template

The future premium path preserves the same code and migration stream:

- separate VPS or VM
- separate `.env.production`
- separate PostgreSQL and Redis
- separate retention and secrets
- same monorepo, Dockerfiles, compose, migrations, and release process

The isolation boundary changes infrastructure ownership, not app architecture.

## Production Docker assets

Added assets:

- [apps/web/Dockerfile](D:\_Projects\operator-inbox\apps\web\Dockerfile)
- [apps/worker/Dockerfile](D:\_Projects\operator-inbox\apps\worker\Dockerfile)
- [docker-compose.prod.yml](D:\_Projects\operator-inbox\docker-compose.prod.yml)
- [.env.production.example](D:\_Projects\operator-inbox\.env.production.example)
- [scripts/deploy-vps.sh](D:\_Projects\operator-inbox\scripts\deploy-vps.sh)

Operational notes:

- `web` and `worker` wait for PostgreSQL and Redis before startup.
- `migrate` must complete successfully before `web` and `worker` come up.
- Docker log rotation is configured with `json-file` limits in the prod compose file.

## Reverse proxy example

An Nginx example is provided at [deploy/nginx/operator-inbox.conf](D:\_Projects\operator-inbox\deploy\nginx\operator-inbox.conf).

Typical production pattern:

- Nginx or Caddy terminates TLS
- proxy to `127.0.0.1:3000`
- keep `worker` private on `127.0.0.1:4000`

## systemd examples

Optional systemd examples are included:

- [deploy/systemd/operator-inbox-stack.service](D:\_Projects\operator-inbox\deploy\systemd\operator-inbox-stack.service)
- [deploy/systemd/operator-inbox-deploy.service](D:\_Projects\operator-inbox\deploy\systemd\operator-inbox-deploy.service)

Use these only if the VPS is being managed with host-level services rather than an external orchestrator.

## Backup and restore for PostgreSQL

Backup example:

```bash
docker compose --env-file .env.production -f docker-compose.prod.yml exec -T postgres \
  pg_dump -U "$POSTGRES_USER" -d "$POSTGRES_DB" --format=custom \
  > backups/operator-inbox-$(date +%F-%H%M%S).dump
```

Restore example:

```bash
docker compose --env-file .env.production -f docker-compose.prod.yml exec -T postgres \
  pg_restore -U "$POSTGRES_USER" -d "$POSTGRES_DB" --clean --if-exists \
  < backups/operator-inbox-YYYY-MM-DD-HHMMSS.dump
```

Guidance:

- take a backup before every production schema migration
- store backups off-host on a retention schedule
- rehearse restore on staging, not only production

## Log rotation

Two layers are expected:

- Docker container logs are capped in [docker-compose.prod.yml](D:\_Projects\operator-inbox\docker-compose.prod.yml)
- optional host logrotate example: [deploy/logrotate/operator-inbox.conf](D:\_Projects\operator-inbox\deploy\logrotate\operator-inbox.conf)

If the deploy script or reverse proxy writes host logs, point them into `/var/log/operator-inbox/`.

## Exact Ubuntu VPS workflow

Initial host setup:

1. Install Docker Engine and the Compose plugin.
2. Create `/srv/operator-inbox`.
3. Clone the repo.
4. Create `.env.production`.
5. Optionally install the systemd unit.

Deploy/update workflow:

1. `cd /srv/operator-inbox`
2. `git fetch origin`
3. `git checkout main`
4. `git pull --ff-only origin main`
5. `bash scripts/deploy-vps.sh`
6. Verify health and rollout controls

## Verification checklist

- `web` responds on `/api/healthz`
- `worker` responds on `/healthz`
- `migrate` exited successfully
- Approval Inbox loads
- app version matches the intended release
- release channel is correct
- recent dead-letter view is empty or understood
- no unexpected tenant config activation happened during deploy
