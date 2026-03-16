# Email Intake

## Purpose

Phase 1 treats email as a governed capture channel, not an execution surface.
Inbound email becomes a normalized `Interaction`. AI may later propose patch sets, but it does not write Vault records directly.

## Primary v1 Path: Vault Inbox Routing

The primary v1 path is a dedicated Vault Inbox mailbox per tenant.

Example:

- `vault+quicklaunch-demo@vault.quicklaunch.local`

How it works:

1. A teammate forwards an email to the Vault Inbox, or includes the Vault Inbox in CC/BCC.
2. The inbound provider receives a webhook-style payload or local fixture event.
3. The intake service resolves the routed mailbox by the Vault Inbox address.
4. The event is normalized into a provider-agnostic email envelope.
5. A `ProcessingRun` is created for ingestion status tracking.
6. The email is deduplicated using:
   - provider event key
   - normalized message idempotency key
7. The message becomes an `Interaction`.
8. Raw email and attachments are stored as `Artifact` records when feasible.
9. An append-only `EventLog` entry records capture.

This path is intentionally safe for v1:

- no mailbox label writes
- no mailbox move/archive writes
- no automatic outbound sends
- no silent mailbox modification

## Forwarding / CC / BCC Path

Phase 1 accepts these capture motions:

- direct forward to the Vault Inbox
- explicit CC to the Vault Inbox
- explicit BCC to the Vault Inbox

Routing assumption in v1:

- mailbox resolution is address-based
- the routed Vault Inbox address identifies the `Mailbox`
- the mailbox default queue becomes the initial interaction queue

This keeps routing deterministic and supportable for a done-with-you install motion.

## Gmail Read-Only Future Path

The repo now includes a Gmail read-only adapter scaffold and simulator.

Current scope:

- normalize fixture payloads shaped like Gmail-readonly sync results
- preserve Gmail message and thread identifiers
- reuse the same persistence path as the Vault Inbox provider

Not implemented in this task:

- OAuth setup
- token refresh
- Gmail polling scheduler
- incremental sync cursors in production
- mailbox writeback

When connected later, Gmail read-only should:

1. authenticate via tenant-configured Google Workspace OAuth
2. read allowed mailbox contents only
3. normalize Gmail messages into the same inbound email schema
4. preserve provider-agnostic business logic downstream

## Local Simulator Usage

Fixture-driven local simulation is the expected development path when live credentials are unavailable.

Vault Inbox simulator:

```bash
pnpm mail:simulate
```

Gmail read-only scaffold simulator:

```bash
pnpm mail:simulate --provider=gmail
```

Override fixture path:

```bash
pnpm mail:simulate --fixture=fixtures/email/vault-inbox-threading.json
```

Primary fixture files:

- `fixtures/email/vault-inbox-threading.json`
- `fixtures/email/gmail-readonly-simulator.json`

## Threading Strategy

Threading is deterministic and intentionally simple in v1.

Priority order:

1. `References`
2. `In-Reply-To`
3. normalized subject + participant set
4. `Message-ID`
5. final hash fallback using mailbox, sender, timestamps, and body

Notes:

- changed-subject replies still thread correctly if `References` or `In-Reply-To` survives
- forwards often break explicit thread linkage, so they may form a new thread if the message headers do not preserve ancestry
- this is acceptable for v1 because the logic is explicit, testable, and provider-agnostic

## What Gets Persisted

The intake layer persists:

- headers
- subject
- from
- to
- cc
- bcc when present
- body text
- body html
- raw email when available
- attachment metadata
- message id
- references
- in-reply-to
- sent date
- received date
- mailbox routing metadata
- provider identifiers

Storage model in v1:

- `Interaction` holds the normalized inbound record
- `Interaction.metadataJson` stores normalized envelope/threading details
- `Interaction.sourceIdentifiersJson` stores provider ids and message ids
- `Artifact(kind=raw_email)` stores raw MIME/body capture when available
- `Artifact(kind=email_attachment)` stores attachment metadata placeholders
- `ProcessingRun` stores ingest lifecycle and duplicate/idempotent status

## Supported Edge Cases

The fixture harness covers:

- reply chains
- forwards
- changed-subject replies
- duplicate webhook events
- attachment-heavy messages

## Known Limitations

- no live SMTP receiver is implemented in this task
- no production object storage integration exists yet for raw MIME bodies or large attachments
- attachment binaries can be referenced in metadata placeholders, but durable blob storage is still a future concern
- subject-based fallback threading can split conversations if reply headers are stripped
- Gmail read-only remains a scaffold, not a connected integration

## Key Files

- `packages/shared/src/mail-intake.ts`
- `packages/db/src/services/mail-intake/email-ingestion-service.ts`
- `packages/db/src/services/mail-intake/vault-inbox-provider.ts`
- `packages/db/src/services/mail-intake/gmail-readonly-provider.ts`
- `apps/web/app/api/mail/vault-inbox/route.ts`
- `apps/web/app/interactions/page.tsx`
- `apps/web/app/interactions/[interactionId]/page.tsx`
