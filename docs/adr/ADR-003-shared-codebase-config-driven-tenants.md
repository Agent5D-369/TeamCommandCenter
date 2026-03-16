# ADR-003: Shared codebase + config-driven tenants

## Status

Accepted

## Context

The product must support QuickLaunch-managed deployments first while preserving a path to isolated premium deployments without schema forks.

## Decision

Use one shared codebase with config-driven tenants, versioned tenant configuration, feature flags, and release channels.

## Consequences

- rollout control is centralized
- per-client schema forks are avoided
- isolated deployments remain possible without business logic divergence
