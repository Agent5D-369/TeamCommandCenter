# ADR-002: ProviderGateway abstraction

## Status

Accepted

## Context

Model providers and runtime services will change over time. Provider-specific assumptions leaking into domain code would cause costly rewrites.

## Decision

Introduce a `ProviderGateway` abstraction so model and inference providers can be swapped without changing business logic.

## Consequences

- provider concerns stay isolated
- business logic remains portable
- testing can rely on mocks and fixtures instead of live credentials
