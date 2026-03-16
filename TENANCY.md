# Tenancy

## Strategy

QuickLaunch Team Command Center uses a shared codebase and config-driven tenant model.

The default v1 install includes one configured mailbox, but the data model and service boundaries must support multiple mailboxes and multiple tenants from the start.

## What Varies by Tenant

- mailbox routing rules
- enabled capture surfaces
- queue defaults
- templates
- feature flags
- release channel
- config versions
- business-hours and digest settings

## What Does Not Vary by Tenant

- schema shape
- core domain model
- approval-first execution model
- proposal and receipt semantics
- event logging model

## Data Model Posture

Every tenant-scoped record must carry a tenant identity or be derivable through a tenant-scoped relationship. The simplest production-minded v1 assumption is explicit tenant IDs on all first-class domain records.

## Configuration Versioning

Tenant configuration changes should be versioned and reviewable. `TenantConfigVersion` exists to make tenant configuration migration-safe and release-safe.

## Release Channels

Tenants can be assigned to `alpha` or `stable` release channels. This enables staged rollouts without schema forks or bespoke branches.

## Future Isolation Path

Premium isolated deployments should reuse the same codebase, same migrations, and same domain contract. Isolation changes the deployment envelope, not the business logic.
