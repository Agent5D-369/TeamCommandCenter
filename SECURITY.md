# Security

## Current v1 posture

QuickLaunch Team Command Center is an approval-first governed execution system. V1 is intentionally ingest-only and read-only with respect to external portals.

- AI proposes, humans approve.
- No automatic sending in v1.
- No mailbox modification rules in v1.
- No silent label, archive, move, or delete actions against connected mailboxes.
- Telegram capture is opt-in per sanctioned source and mode, not ambient surveillance.

## Ingest-only and read-only boundaries

- Email Phase 1 primary path is Vault Inbox forwarding / CC / BCC into a dedicated intake address.
- Gmail support is future read-only access only; it is not authorized to send mail or modify mailbox state in v1.
- Telegram support captures only sanctioned DM, full-capture source, or mention/command-triggered flows.
- Proposal generation never writes core Vault records directly.
- Approval actions are the only route that can materialize Tasks, Decisions, Profiles, or DraftReplies.

## Authentication and authorization

- Local session auth is implemented for v1 operator use.
- Sessions are signed, `httpOnly`, and tenant-scoped.
- Admin and Approval Inbox routes are protected.
- Membership role checks gate admin routes.
- Queue visibility is scaffolded through membership queue scopes so support staff do not need separate tenant instances.
- Approval actions derive actor identity from the signed session, not untrusted request payloads.

## Receipt and audit expectations

- Every approved AI-suggested change should retain the original suggestion, the final human-reviewed value, and linked receipts.
- `EventLog` is append-only and records provisioning, intake, proposal generation failures/successes, edits, approvals, and rollout changes.
- `ProcessingRun` captures execution traces, idempotency keys, and failure metadata for retry/dead-letter handling.

## Raw artifact handling

- Raw email source and attachment metadata may be stored as `Artifact` records when operationally necessary.
- Raw artifacts are potentially sensitive and should be restricted to authorized operators.
- Artifact storage keys should be treated as sensitive references and must not be exposed beyond intended operator views.
- Transcript placeholders are allowed in v1, but broad embedding over all raw content is not.

## Retention basics

- V1 keeps soft-delete scaffolding where appropriate so operators can review trash before permanent removal.
- Tenant-specific retention periods should be configured per deployment before production launch.
- Demo fixtures and mocked integrations must stay clearly labeled and isolated from production data.

## Tenant isolation

- The product uses a shared codebase with tenant-scoped records, not bespoke schema forks.
- Every operational read/write path must carry tenant scope.
- Feature flags, config versions, usage metering, and observability all remain tenant-local.
- Cross-tenant admin access is out of scope for standard operator roles.

## Config and feature flag safeguards

- `TenantConfigVersion` provides versioned config activation rather than ad hoc mutation.
- Feature flags are per-tenant and release-channel aware.
- Release metadata and migration notes are operator-visible before rollout.
- Intake secrets, auth secrets, and provider keys must be injected from deployment environment, never committed.

## Operational safeguards in v1

- Intake endpoints are rate-limited and protected by a shared ingest secret.
- Inbound email and Telegram processing use idempotency keys to avoid duplicate record creation.
- Failed jobs are visible through operator observability and dead-letter views.
- Operator-facing error boundaries explicitly preserve the no-auto-send, approval-first contract.

## Remaining launch work

- Add production secret rotation procedures.
- Add deployment-specific retention defaults.
- Add backup and restore validation for raw artifacts and database state.
- Add incident response runbooks and access review procedures.
