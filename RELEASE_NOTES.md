# Release Notes

## 0.1.0-rc.1

QuickLaunch Team Command Center, Phase 1: Email-First Core, is now in release-candidate prep.

## Implemented

- multi-tenant governed execution model with Prisma-backed Vault records
- Vault Inbox email intake with deterministic threading, idempotency, artifacts, and receipts
- Telegram Portal with DM, full-capture, and mention-only modes
- provider-agnostic Proposal Engine with structured proposal outputs
- Approval Inbox with item-level edit, approve, reject, and needs-clarification flows
- Vault views for tasks, decisions, profiles, interactions, personal views, and search
- tenant provisioning, Ops Admin Wizard, onboarding/preferences, knowledge base, feature flags, rollout controls, telemetry, and calibration harness
- auth/session protection, admin route protection, structured logging, observability, dead-letter, and trash views
- deployment assets for Docker Compose, Ubuntu VPS rollout, and shared QuickLaunch-managed installs

## Simulated Or Mocked

- default Proposal Engine provider behavior is mocked unless a real provider key is configured
- Gmail OAuth read-only path is scaffolded and simulated only
- future portals are adapter stubs only: Meetings, Microsoft 365, Slack, WhatsApp, OpenClaw
- outbound messaging remains copy-only; there is no automatic sending in v1

## Gmail OAuth Read-Only Remaining Work

- real Google OAuth client setup and secure token storage
- incremental sync cursor persistence against real mailbox state
- mailbox installation and consent flow for managed deployments
- production-grade error handling for revoked tokens and Google rate limits
- operator setup UX for mailbox verification and re-auth

## Meetings And Future Portals Remaining Work

- real capture adapters and normalized payload mappers
- source installation/auth flows
- governance rules specific to each channel surface
- channel-specific artifact handling and retention behavior
- operational runbooks for tenant support and incident handling

## Before First Design-Partner Deployment

- run the full test suite in an environment where Vitest and Playwright worker processes are allowed
- verify the end-to-end demo on a real local stack with Postgres, Redis, web, and worker running
- connect at least one real provider path for model execution if design partners require non-mock proposals
- harden distributed rate limiting and production session posture beyond local/demo defaults
- complete retention policy decisions and support procedures for raw artifacts
- finish staging verification and rollback drills with real container rollout steps

## Rollout And Update Caveats

- shared-codebase rollout is the default; tenant differences must remain in config versions and feature flags
- migrations and config changes should ship together with post-deploy verification
- `ProcessingRun` is acting as the v1 queue runner; Approval Inbox behavior is not coupled to that implementation detail
- local/demo bootstrap uses deterministic fixtures and is for operator verification, not live ingestion

## Known Risks

- Vitest execution is currently environment-sensitive because worker subprocesses are blocked in this desktop sandbox
- Playwright is added, but browser/runtime verification still depends on a machine with Playwright browsers installed and a running local stack
- Gmail OAuth read-only is not production-connected yet
- distributed rate limiting is not implemented yet; current rate limiting is instance-local
- local password auth is practical for managed v1 installs, but not yet SSO-grade
