# Architecture

## System Summary

QuickLaunch Team Command Center is a governed execution-capture system. In Phase 1, Email and Telegram are input portals, `Interaction` is the first-class domain object, `Proposal` is the AI-generated change candidate, `Approval Inbox` is the required human checkpoint, and the `Vault` is the durable destination of approved changes.

The core rule is simple: AI may propose changes, but it may not write authoritative records directly.

## Governing Flow

1. A channel adapter receives inbound source material from Email or Telegram.
2. The system stores raw inbound metadata and feasible artifacts.
3. The inbound payload is normalized into an `Interaction`.
4. A proposal engine produces structured `ProposalItems` only.
5. Every `ProposalItem` references one or more `Receipts`.
6. Humans review the proposal in the `Approval Inbox`.
7. Approved items write into the `Vault`.
8. Every approved write appends to `EventLog`.

## Core Architectural Rules

- `Interaction` is first-class and source-preserving.
- `Proposal` and `ProposalItem` are the only AI write products.
- `Receipt` is mandatory for every proposed item.
- `EventLog` is append-only.
- `Approval Inbox` is the flagship operational surface.
- Business logic must stay provider-agnostic.
- Runtime providers must be replaceable without rewriting domain services.
- All inbound processing must be idempotent.

## Runtime Shape

### `apps/web`

The web app hosts:

- operator-facing UI
- Approval Inbox surface
- dashboard and admin shells
- health and readiness endpoints

### `apps/worker`

The worker hosts:

- background processing shell
- ingestion orchestration
- retry and reprocess hooks
- telemetry and queue processing seams

### `packages/shared`

Shared package for:

- domain enums and types
- validation schemas
- demo-mode fixtures
- UI utility helpers

### `packages/config`

Centralized environment parsing with Zod. No app should read raw environment variables directly after bootstrap.

### `packages/db`

Prisma schema package and database access layer. Persistence stays thin, with service-layer orchestration living outside raw route handlers.

## Provider Isolation

Two abstraction seams are required from the start:

- `ChannelAdapter`: captures inbound material from Email, Telegram, and future portals.
- `ProviderGateway`: wraps model/runtime providers so proposal generation can be swapped later.

These interfaces are part of the system contract even though the scaffold does not implement real providers yet.

## Vault-first Model

The `Vault` is the durable product surface. Portals are replaceable. In v1, the simplest production-minded implementation is relational storage in PostgreSQL with Prisma-managed schema evolution, but domain services must treat the Vault as a business boundary rather than a database convenience.

## Tenancy

V1 uses a shared codebase and config-driven tenants. Tenant differences are expressed through configuration, mailbox routing, feature flags, release channels, and templates rather than schema forks.

See [TENANCY.md](./TENANCY.md).

## Out of Scope in This Scaffold

- live Email or Telegram credentials
- mailbox write operations
- automatic outbound sending
- direct AI writes to authoritative records
- custom per-client schema variants
