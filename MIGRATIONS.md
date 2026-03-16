# Migrations

## Strategy

Schema evolution is centralized and migration-safe. V1 uses Prisma-managed schema changes with one migration stream shared across tenants.

## Rules

- no per-client schema forks
- no manual production hotfix SQL without reconciliation
- all structural changes move through versioned migrations
- config changes are versioned independently from schema changes

## Rollback Notes

Rollback must be treated as a release operation, not an ad hoc database action.

Preferred rollback order:

1. disable the affected feature flag or tenant config path
2. roll application version back if the schema is backward-compatible
3. use forward-fix migrations when destructive rollback would risk data loss

The simplest v1 posture is to avoid irreversible destructive migrations unless they are absolutely necessary and already covered by a data migration plan.

## Tenant Config Versioning

Tenant behavior changes must be versioned through `TenantConfigVersion`, not hidden inside environment drift or one-off scripts.

Config versioning should support:

- explicit version numbers
- rollout notes
- release channel targeting
- reversible activation where feasible

## Release Channels

Two channels exist from the start:

- `alpha` for early validation and internal tenants
- `stable` for default managed rollouts

The app UI should expose current app version and release channel so operators can reason about behavior during support and incident response.

## Current Scaffold State

This scaffold now includes:

- Prisma schema package
- an initial committed SQL migration for the v1 domain model
- a demo seed path

Current limitation:

- migration application is not verified in this repository session because a live local PostgreSQL target was not available to complete `prisma migrate deploy`
