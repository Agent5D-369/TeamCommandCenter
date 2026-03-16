# Email Intake

## Phase 1 Paths

Email supports two capture paths in Phase 1:

1. Vault Inbox forwarding / CC / BCC path
2. Gmail / Google Workspace read-only path

## Intake Principles

- every inbound message or supported drop becomes an `Interaction`
- raw inbound material should be stored as `Artifact` records when feasible
- AI may propose structured changes only
- no silent mailbox modifications in v1
- no automatic outbound sends in v1

## Local Development

The current scaffold does not connect to live mail providers. Integration work should be built behind channel adapter interfaces with mocks, fixtures, and local simulators.

## Future Work

- MIME normalization
- attachment capture policy
- deduplication and idempotency keys
- threading strategy
- mailbox routing to queues
- receipt generation from message evidence
