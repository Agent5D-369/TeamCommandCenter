# Operations

## Current Operations Scope

This scaffold defines the operational shape of the system without implementing full production observability yet.

## Observability Priorities

- request and worker health endpoints
- structured logs with tenant-safe fields
- proposal processing telemetry
- retry and reprocess visibility
- queue backlog visibility
- release channel and app version visibility

## Failure Handling

Operational failures in this product must favor containment over hidden automation.

Initial rules:

- failed ingestion should be retryable
- failed proposal generation should be reviewable
- approval actions should be auditable
- no background job should silently mutate mailbox state
- manual reprocess and retry actions must exist

## Support Workflow

The support posture for v1 should include:

- identify tenant and release channel
- confirm current app version
- inspect interaction, proposal, and event history
- determine whether failure is provider, parsing, proposal, approval, or persistence related
- retry or reprocess through explicit operator action

## To Expand Before Launch

- alerting thresholds
- on-call runbooks
- incident severity levels
- backup and restore procedures
- queue drain and replay procedures
- retention operations
