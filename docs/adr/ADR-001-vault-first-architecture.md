# ADR-001: Vault-first architecture

## Status

Accepted

## Context

The product's durable value is the governed system of record, not the capture portal. Email and Telegram are replaceable inputs.

## Decision

Design the system around the Vault as the durable product boundary. Portals feed `Interactions`; proposals and approvals govern what is written to the Vault.

## Consequences

- provider integrations remain replaceable
- approval-first logic stays central
- persistence and audit concerns remain core to the design
