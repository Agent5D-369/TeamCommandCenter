# Migrations

## Core principle

There is one shared schema migration stream for all tenants. Tenants do not get bespoke schema forks.

Application rollout safety comes from three layers working together:

- schema migrations
- tenant config versioning
- feature flags and release channels

## Schema migration flow

Local development flow:

1. Update [packages/db/prisma/schema.prisma](D:\_Projects\operator-inbox\packages\db\prisma\schema.prisma).
2. Generate a migration:
   `pnpm db:migrate`
3. Review generated SQL under [packages/db/prisma/migrations](D:\_Projects\operator-inbox\packages\db\prisma\migrations).
4. Run:
   `pnpm db:generate`
   `pnpm lint`
   `pnpm typecheck`
   `pnpm test`
5. Document operator impact in release notes when needed.

Deployment flow:

1. Back up PostgreSQL.
2. Deploy the new artifact.
3. Run:
   `pnpm db:migrate:deploy`
4. Verify app and worker health before broad rollout.

## Tenant config migration flow

Not every behavior change should be a schema migration.

Use `TenantConfigVersion` when:

- queue policy changes
- mailbox routing changes
- source mode changes
- approval strictness changes
- operator preferences or onboarding defaults change

Recommended flow:

1. Create a candidate config version.
2. Attach rollout and migration notes.
3. Test on `alpha` tenants first.
4. Activate once the release is healthy.
5. Preserve the previously active version for rollback reference.

## Rollback notes

Rollback is an operational procedure, not a reflexive `down` migration.

Preferred rollback order:

1. Disable or narrow the affected feature flag.
2. Re-activate the last known-good `TenantConfigVersion`.
3. Roll application code back if the schema is backward-compatible.
4. Prefer forward-fix migrations over destructive down-migrations.

Rules:

- avoid irreversible destructive migrations unless already paired with a data plan
- do not hotfix production schema manually without reconciling the migration history
- if a migration changes data shape, verify seed/demo scripts and provisioning scripts too

## Release channels

Two channels exist from the start:

- `alpha`
- `stable`

Recommended use:

- land new schema and code behind flags
- validate behavior on internal and alpha tenants first
- promote to stable only after observability and Approval Inbox behavior look clean

## Post-deploy verification checklist

Run after every staging or production deploy:

1. `migrate` step completed successfully
2. [apps/web/app/api/healthz/route.ts](D:\_Projects\operator-inbox\apps\web\app\api\healthz\route.ts) returns healthy
3. [apps/web/app/api/readyz/route.ts](D:\_Projects\operator-inbox\apps\web\app\api\readyz\route.ts) returns healthy
4. [apps/worker/src/index.ts](D:\_Projects\operator-inbox\apps\worker\src\index.ts) responds on `/healthz`
5. admin rollout view loads and shows the expected app version
6. dead-letter view shows no unexpected failed runs
7. Approval Inbox loads and can read pending proposals
8. observability view shows inbound events and queue depth as expected
9. tenant config version is still the intended active version
10. feature flags match the rollout plan

## Shared-codebase update rules

- one migration stream
- one release artifact
- tenant-specific rollout by config and flags, not schema forks
- premium isolated deployments use the same migration history

## Current repo state

This repo now includes:

- committed Prisma migrations
- Dockerized production migration support
- tenant config versioning
- release channel support
- rollout controls and post-deploy verification surfaces
