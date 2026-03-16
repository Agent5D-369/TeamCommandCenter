# Security

## Current Security Posture

This repository is in scaffold stage. Security controls documented here are design commitments, not a claim of production readiness.

## Core Liability Posture

- The system is approval-first by design.
- AI is not allowed to write authoritative records directly.
- Source-backed receipts are required for proposed changes.
- No automatic outbound sending is permitted in v1.
- No silent mailbox modifications are permitted in v1.

## Initial Security Priorities

- strong tenant scoping on all reads and writes
- append-only event logging for critical actions
- secrets management outside source control
- least-privilege provider access
- clear separation between mocked and real integrations
- auditable approval and rejection actions

## Data Handling

- Raw inbound content should be stored only when operationally necessary and policy-allowed.
- Attachments and raw artifacts must be treated as potentially sensitive.
- Retention rules must be configurable per deployment.

## Authentication and Authorization

The scaffold does not yet implement auth. Production-minded v1 requires:

- authenticated admin access
- role-aware queue visibility
- restricted access to tenant settings and source configuration
- approval actions attributable to a human operator

## Security Status

Before launch, this document should be expanded to cover:

- auth architecture
- secrets handling
- encryption posture
- audit controls
- incident response
- vendor and provider trust boundaries
