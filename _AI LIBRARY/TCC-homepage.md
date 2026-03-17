---
created: 2026-03-17T10:35:14 (UTC -06:00)
tags: []
source: http://localhost:3000/
author: 
---

# QuickLaunch Team Command Center |

> ## Excerpt
> Governed execution-capture system scaffold for QuickLaunch Team Command Center.

---
**AI proposes, humans approve.** Approval-first automation is required.No automatic sending in v1.

Demo Adminquicklaunch-demo

Email-First Core

Governed execution-capture system

Vault-first, approval-first orchestration for Email and Telegram intake. The Vault Inbox path now normalizes inbound email into governed \`Interaction\` records with fixture-driven local simulation and reviewable artifacts.

Releasealpha

Version0.1.0-dev

Demo modeEnabled

Execution targetlocal

Approval Inbox

## 8 items pending

ProposalItems remain reviewable and editable before any write reaches the Vault.

draft

pending\_review

approved

rejected

needs\_clarification

superseded

Queues

## Native v1 queue topology

Support5

Sales3

Ops4

Leadership1

Capture Surfaces

## Email-First Core

Email and Telegram are the only real capture surfaces in Phase 1.

-   Vault Inbox forwarding / CC / BCC path
-   Gmail / Google Workspace read-only path
-   Telegram DM, full-capture, and mention-only modes

Provider isolation

## Abstractions committed before integrations

\`ChannelAdapter\` protects portal-specific capture logic.

\`ProviderGateway\` protects AI/runtime portability.

Approval and Vault writes stay provider-agnostic and review-first.

Health endpoints

## Local runtime checks

Personal View[/me](http://localhost:3000/me?tenant=quicklaunch-demo)

Worker health is exposed separately on port 4000.

Demo tenants

## QuickLaunch Demo Tenant

Demo mode exposes placeholder counts and proposal summaries without touching live credentials.

Proposal patch set drafted from inbound email thread with receipt placeholders attached.
