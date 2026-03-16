# Repository Agent Rules

## Product Context

- Product name: QuickLaunch Team Command Center
- Phase label: Email-First Core
- Internal codename: `operator-inbox`
- This repository builds a governed execution-capture system, not a generic agent platform.

## Working Rules

- Preserve approval-first behavior at all times.
- Never implement AI direct writes to Vault records.
- Treat `Interaction`, `Proposal`, `ProposalItem`, `Receipt`, `Approval Inbox`, and `Vault` as first-class concepts.
- Keep provider-specific logic behind adapter interfaces.
- Favor service-layer architecture over thick route handlers.
- Keep business logic provider-agnostic.
- Label mocked or simulated integrations explicitly.
- Do not block progress on missing credentials.

## Change Discipline

Before writing code for a task, provide:

1. implementation plan
2. assumptions
3. file tree changes
4. risks

After implementation, run relevant validation and summarize:

- lint
- typecheck
- tests

## v1 Boundaries

- Email and Telegram are the only real capture surfaces in Phase 1.
- No automatic outbound sending.
- No silent mailbox label or move writes.
- No bespoke per-client schema forks.
- No speculative infrastructure beyond documented v1 needs.

## Repo Preferences

- Use `pnpm` workspaces.
- Keep TypeScript in strict mode.
- Prefer thin UI endpoints and explicit service seams.
- Add docs when architecture or operations assumptions change.
