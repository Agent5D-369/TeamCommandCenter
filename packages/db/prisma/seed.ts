import { randomBytes, scryptSync } from "node:crypto";
import { PrismaClient, type Prisma } from "@prisma/client";
import { getServerRuntimeConfig } from "@operator-inbox/config";
import { createDefaultKnowledgeBase, createDefaultTenantPreferences } from "@operator-inbox/shared";

const prisma = new PrismaClient();
const runtime = getServerRuntimeConfig();
const toJson = (value: Prisma.InputJsonValue): Prisma.InputJsonValue => value;
const demoPassword = "quicklaunch-demo";

function hashSeedPassword(password: string) {
  const salt = randomBytes(16).toString("hex");
  const derivedKey = scryptSync(password, salt, 64).toString("hex");
  return `scrypt$${salt}$${derivedKey}`;
}

async function resetTenantData(tenantId: string) {
  await prisma.$transaction([
    prisma.eventLog.deleteMany({ where: { tenantId } }),
    prisma.usageMeter.deleteMany({ where: { tenantId } }),
    prisma.processingRun.deleteMany({ where: { tenantId } }),
    prisma.memoryCard.deleteMany({ where: { tenantId } }),
    prisma.draftReply.deleteMany({ where: { tenantId } }),
    prisma.decision.deleteMany({ where: { tenantId } }),
    prisma.task.deleteMany({ where: { tenantId } }),
    prisma.receipt.deleteMany({ where: { tenantId } }),
    prisma.proposalItem.deleteMany({ where: { tenantId } }),
    prisma.proposal.deleteMany({ where: { tenantId } }),
    prisma.artifact.deleteMany({ where: { tenantId } }),
    prisma.interaction.deleteMany({ where: { tenantId } }),
    prisma.project.deleteMany({ where: { tenantId } }),
    prisma.profile.deleteMany({ where: { tenantId } }),
    prisma.mailbox.deleteMany({ where: { tenantId } }),
    prisma.source.deleteMany({ where: { tenantId } }),
    prisma.queue.deleteMany({ where: { tenantId } }),
    prisma.featureFlag.deleteMany({ where: { tenantId } }),
    prisma.systemSetting.deleteMany({ where: { tenantId } }),
    prisma.adminUser.deleteMany({ where: { tenantId } }),
    prisma.membership.deleteMany({ where: { tenantId } }),
    prisma.tenantConfigVersion.deleteMany({ where: { tenantId } })
  ]);
}

async function main() {
  if (!runtime.seedDemoMode) {
    console.log("[db:seed] skipped because SEED_DEMO_MODE is disabled.");
    return;
  }

  const adminUser = await prisma.user.upsert({
    where: { email: "admin@quicklaunch.demo" },
    update: {
      fullName: "Demo Admin",
      passwordHash: hashSeedPassword(demoPassword)
    },
    create: {
      email: "admin@quicklaunch.demo",
      fullName: "Demo Admin",
      passwordHash: hashSeedPassword(demoPassword)
    }
  });

  const tenant = await prisma.tenant.upsert({
    where: { slug: "quicklaunch-demo" },
    update: {
      name: "QuickLaunch Demo Tenant",
      status: "active",
      releaseChannel: "alpha",
      defaultTimezone: runtime.defaultTimezone
    },
    create: {
      slug: "quicklaunch-demo",
      name: "QuickLaunch Demo Tenant",
      status: "active",
      releaseChannel: "alpha",
      defaultTimezone: runtime.defaultTimezone
    }
  });

  await prisma.tenant.update({
    where: { id: tenant.id },
    data: {
      currentConfigVersionId: null
    }
  });

  await resetTenantData(tenant.id);

  await prisma.membership.create({
    data: {
      tenantId: tenant.id,
      userId: adminUser.id,
      role: "admin",
      queueScopeJson: {
        allow: ["Support", "Sales", "Ops", "Leadership"]
      }
    }
  });

  await prisma.adminUser.create({
    data: {
      tenantId: tenant.id,
      userId: adminUser.id,
      title: "Founding Operator",
      isPrimary: true
    }
  });

  const configVersion = await prisma.tenantConfigVersion.create({
    data: {
      tenantId: tenant.id,
      version: 1,
      schemaVersion: 1,
      releaseChannel: "alpha",
      rolloutStatus: "active",
      createdByUserId: adminUser.id,
      activatedAt: new Date(),
      notes: "Initial demo tenant configuration",
      configJson: {
        captureSurfaces: ["email", "telegram"],
        approvalInboxBatching: true,
        demoMode: true
      }
    }
  });

  await prisma.tenant.update({
    where: { id: tenant.id },
    data: {
      currentConfigVersionId: configVersion.id
    }
  });

  await prisma.featureFlag.createMany({
    data: [
      {
        tenantId: tenant.id,
        key: "approval_inbox_batching",
        type: "boolean",
        enabled: true,
        description: "Enable batch actions in Approval Inbox.",
        releaseChannel: "stable",
        configJson: {}
      },
      {
        tenantId: tenant.id,
        key: "proposal_risk_scoring",
        type: "ops_preview",
        enabled: true,
        description: "Expose risk scoring on proposal cards.",
        releaseChannel: "alpha",
        configJson: {}
      },
      {
        tenantId: tenant.id,
        key: "gmail_readonly_capture",
        type: "boolean",
        enabled: false,
        description: "Gate Gmail read-only path until credentials are configured.",
        releaseChannel: "alpha",
        configJson: {}
      }
    ]
  });

  const queues = await Promise.all(
    ([
      ["Support", "Support Queue"],
      ["Sales", "Sales Queue"],
      ["Ops", "Ops Queue"],
      ["Leadership", "Leadership Queue"]
    ] as const).map(([key, name]) =>
      prisma.queue.create({
        data: {
          tenantId: tenant.id,
          key,
          name,
          visibility: key === "Leadership" ? "restricted" : "standard",
          description: `${name} for governed execution review.`
        }
      })
    )
  );

  const opsQueue = queues.find((queue) => queue.key === "Ops");
  const supportQueue = queues.find((queue) => queue.key === "Support");
  const leadershipQueue = queues.find((queue) => queue.key === "Leadership");

  const mailbox = await prisma.mailbox.create({
        data: {
          tenantId: tenant.id,
          queueId: opsQueue?.id ?? null,
          name: "Vault Inbox",
      emailAddress: "vault-inbox@quicklaunch.demo",
      mailboxType: "vault_inbox",
      vaultInboxRoute: "ops/vault-inbox",
      gmailOauthReadonlyStatus: "not_configured",
      routingRulesJson: {
        defaultQueue: "Ops",
        routeByAddress: true
      },
      captureRulesJson: {
        allowForwarding: true,
        allowCc: true,
        allowBcc: true
      },
      isDefault: true
    }
  });

  const source = await prisma.source.create({
    data: {
      tenantId: tenant.id,
      queueId: opsQueue?.id ?? null,
      kind: "email",
      mode: "vault_inbox_forwarding",
      status: "active",
      displayName: "Vault Inbox Forwarding",
      allowedUserIdsJson: [adminUser.id],
      configJson: {
        mailboxType: "vault_inbox",
        capturePolicy: "forward_cc_bcc"
      }
    }
  });

  const [, , telegramMentionOnlySource] =
    await Promise.all([
      prisma.source.create({
        data: {
          tenantId: tenant.id,
          queueId: opsQueue?.id ?? null,
          kind: "telegram",
          mode: "telegram_dm",
          status: "active",
          displayName: "Telegram DM Intake",
          allowedUserIdsJson: [adminUser.id],
          configJson: {
            chatId: "",
            threadId: null,
            botUsername: "@quicklaunch_demo_bot",
            capturePlainLanguage: true
          }
        }
      }),
      prisma.source.create({
        data: {
          tenantId: tenant.id,
          queueId: opsQueue?.id ?? null,
          kind: "telegram",
          mode: "telegram_full_capture",
          status: "active",
          displayName: "Ops Inbox Full-Capture Group",
          allowedUserIdsJson: [adminUser.id],
          configJson: {
            chatId: "-100200",
            threadId: "ops-thread-42",
            botUsername: "@quicklaunch_demo_bot",
            capturePlainLanguage: true
          }
        }
      }),
      prisma.source.create({
        data: {
          tenantId: tenant.id,
          queueId: leadershipQueue?.id ?? null,
          kind: "telegram",
          mode: "telegram_mention_only",
          status: "active",
          displayName: "Leadership Mention-Only Group",
          allowedUserIdsJson: [adminUser.id],
          configJson: {
            chatId: "-100300",
            threadId: null,
            botUsername: "@quicklaunch_demo_bot",
            capturePlainLanguage: true
          }
        }
      })
    ]);

  await prisma.mailbox.update({
    where: { id: mailbox.id },
    data: {
      sourceId: source.id
    }
  });

  const project = await prisma.project.create({
        data: {
          tenantId: tenant.id,
          queueId: opsQueue?.id ?? null,
          name: "Ops Inbox",
      slug: "ops-inbox",
      description: "Default operational project for governed inbound work.",
      status: "active",
      metadataJson: {
        default: true
      }
    }
  });

  const profiles = await Promise.all(
    [
      {
        displayName: "Avery Stone",
        email: "avery@prospect.example",
        telegramHandle: "@averystone"
      },
      {
        displayName: "Jordan Rivera",
        email: "jordan@client.example",
        telegramHandle: "@jordr"
      },
      {
        displayName: "Morgan Lee",
        email: "morgan@vendor.example",
        telegramHandle: null
      },
      {
        displayName: "Jordan Rivera Alt",
        email: "jordan+ops@client.example",
        telegramHandle: "@jordr",
        phone: "+1-555-0139"
      }
    ].map((profile) =>
      prisma.profile.create({
        data: {
          tenantId: tenant.id,
          displayName: profile.displayName,
          email: profile.email,
          telegramHandle: profile.telegramHandle,
          phone: "phone" in profile ? profile.phone ?? null : null,
          metadataJson: {
            seeded: true
          }
        }
      })
    )
  );

  const interactions = await Promise.all(
    [
      {
        profileId: profiles[0]?.id,
        queueId: supportQueue?.id,
        inboundEventKey: "email:thread-1001:message-1",
        idempotencyKey: "ingest:email:thread-1001:message-1",
        externalThreadId: "thread-1001",
        externalMessageId: "message-1",
        subject: "Need support with onboarding exports",
        normalizedText:
          "Customer is asking for onboarding export guidance and a follow-up task.",
        summary: "Support request requesting export steps and internal follow-up.",
        metadataJson: {
          portal: "email",
          mailboxPath: "vault-inbox"
        }
      },
      {
        profileId: profiles[0]?.id,
        queueId: supportQueue?.id,
        inboundEventKey: "email:thread-1001:message-2",
        idempotencyKey: "ingest:email:thread-1001:message-2",
        externalThreadId: "thread-1001",
        externalMessageId: "message-2",
        subject: "RE: Need support with onboarding exports",
        normalizedText:
          "Customer followed up asking whether support can also confirm the export timing.",
        summary: "Same-thread follow-up that can use low-risk batch approval.",
        metadataJson: {
          portal: "email",
          mailboxPath: "vault-inbox"
        }
      },
      {
        profileId: profiles[2]?.id,
        queueId: queues.find((queue) => queue.key === "Sales")?.id,
        inboundEventKey: "email:thread-2100:message-1",
        idempotencyKey: "ingest:email:thread-2100:message-1",
        externalThreadId: "thread-2100",
        externalMessageId: "message-1",
        subject: "Can your team walk us through rollout packaging?",
        normalizedText:
          "Prospect wants a sales follow-up and asks for a recommended owner from the go-to-market team.",
        summary: "Sales follow-up candidate for the Approval Inbox.",
        metadataJson: {
          portal: "email",
          mailboxPath: "vault-inbox"
        }
      },
      {
        profileId: profiles[1]?.id,
        queueId: opsQueue?.id,
        inboundEventKey: "email:thread-3000:message-4",
        idempotencyKey: "ingest:email:thread-3000:message-4",
        externalThreadId: "thread-3000",
        externalMessageId: "message-4",
        subject: "Please update our renewal contact",
        normalizedText:
          "Customer wants the primary renewal contact updated and requests confirmation copy.",
        summary: "Profile update and reply draft candidate.",
        metadataJson: {
          portal: "email",
          mailboxPath: "vault-inbox"
        }
      },
      {
        profileId: profiles[2]?.id,
        queueId: leadershipQueue?.id,
        sourceId: telegramMentionOnlySource.id,
        inboundEventKey: "telegram:chat-880:message-29",
        idempotencyKey: "ingest:telegram:chat-880:message-29",
        externalThreadId: "chat-880",
        externalMessageId: "message-29",
        subject: "Telegram vendor check-in",
        normalizedText:
          "Vendor requested a leadership decision on a delivery exception and tagged the team.",
        summary: "Leadership queue escalation candidate.",
        metadataJson: {
          portal: "telegram",
          mode: "mention_only"
        }
      }
    ].map((interaction, index) =>
      prisma.interaction.create({
        data: {
          tenantId: tenant.id,
          sourceId: "sourceId" in interaction ? interaction.sourceId : source.id,
          mailboxId: index < 2 ? mailbox.id : null,
          queueId: interaction.queueId ?? null,
          projectId: project.id,
          profileId: interaction.profileId ?? null,
          inboundEventKey: interaction.inboundEventKey,
          idempotencyKey: interaction.idempotencyKey,
          direction: "inbound",
          status: "captured",
          externalThreadId: interaction.externalThreadId,
          externalMessageId: interaction.externalMessageId,
          sourceThreadKey: interaction.externalThreadId,
          subject: interaction.subject,
          normalizedText: interaction.normalizedText,
          summary: interaction.summary,
          sourceReceivedAt: new Date(),
          occurredAt: new Date(),
          sourceIdentifiersJson: toJson({
            threadId: interaction.externalThreadId,
            messageId: interaction.externalMessageId
          }),
          metadataJson: toJson(interaction.metadataJson)
        }
      })
    )
  );

  const artifacts = await Promise.all(
    interactions.map((interaction, index) =>
      prisma.artifact.create({
        data: {
          tenantId: tenant.id,
          interactionId: interaction.id,
          sourceId: index < 4 ? source.id : telegramMentionOnlySource.id,
          mailboxId: index < 4 ? mailbox.id : null,
          kind: index < 4 ? "raw_email" : "telegram_message",
          status: "available",
          storageKey: `demo/${interaction.id}/artifact-${index + 1}.json`,
          contentType: index < 4 ? "message/rfc822" : "application/json",
          fileName: index < 4 ? `message-${index + 1}.eml` : null,
          sizeBytes: 2048 + index * 128,
          sourceExcerpt: interaction.summary,
          transcriptText:
            index === 4 ? "Transcript placeholder for Telegram escalation thread." : null,
          metadataJson: toJson({
            seeded: true
          })
        }
      })
    )
  );

  const processingRuns = await Promise.all(
    interactions.map((interaction, index) =>
      prisma.processingRun.create({
        data: {
          tenantId: tenant.id,
          sourceId: index < 4 ? source.id : telegramMentionOnlySource.id,
          mailboxId: index < 4 ? mailbox.id : null,
          interactionId: interaction.id,
          runType: "proposal_generate",
          status: "succeeded",
          idempotencyKey: `proposal-run:${interaction.id}`,
          inputJson: toJson({
            interactionId: interaction.id
          }),
          outputJson: toJson({
            seededProposal: true
          }),
          startedAt: new Date(),
          finishedAt: new Date()
        }
      })
    )
  );

  const proposals = await Promise.all(
    interactions.map((interaction, index) =>
      prisma.proposal.create({
        data: {
          tenantId: tenant.id,
          interactionId: interaction.id,
          originRunId: processingRuns[index]?.id ?? null,
          state: index === 4 ? "needs_clarification" : "pending_review",
          summary: [
            "Create support task and capture response guidance.",
            "Approve low-risk support follow-up in the same thread.",
            "Create sales follow-up task and assign steward.",
            "Update profile and prepare copy-only reply.",
            "Escalate to leadership with clarification request."
          ][index]!,
          rationale:
            "Generated from seeded demo interaction to illustrate approval-first patch sets.",
          patchSetJson: toJson({
            seeded: true,
            itemCount: [2, 1, 1, 2, 1][index]
          }),
          riskScore: [0.24, 0.18, 0.29, 0.41, 0.72][index]!,
          qualityScore: [0.88, 0.84, 0.82, 0.8, 0.74][index]!,
          providerKey: "mock-provider",
          modelKey: "mock-governed-v1"
        }
      })
    )
  );

  const firstTaskItem = await prisma.proposalItem.create({
    data: {
      tenantId: tenant.id,
      proposalId: proposals[0]!.id,
      operation: "create",
      targetType: "task",
      title: "Create onboarding export follow-up task",
      description: "Track support follow-up for export guidance.",
      patchJson: toJson({
        title: "Send onboarding export steps",
        queue: "Support"
      }),
      state: "pending_review",
      riskScore: 0.21,
      qualityScore: 0.88
    }
  });

  await prisma.proposalItem.create({
    data: {
      tenantId: tenant.id,
      proposalId: proposals[0]!.id,
      operation: "create",
      targetType: "decision",
      title: "Capture support handling decision",
      description: "Document the recommended customer handling direction.",
      patchJson: toJson({
        wording: "Provide export steps and ask one clarifying question."
      }),
      state: "pending_review",
      riskScore: 0.25,
      qualityScore: 0.85
    }
  });

  const profileUpdateItem = await prisma.proposalItem.create({
    data: {
      tenantId: tenant.id,
      proposalId: proposals[3]!.id,
      operation: "update",
      targetType: "profile",
      targetId: profiles[1]!.id,
      title: "Update renewal contact profile metadata",
      description: "Store the new renewal contact details in the Vault profile.",
      patchJson: toJson({
        displayName: "Jordan Rivera",
        email: "jordan@client.example",
        notes: "Renewals contact update requested by the customer.",
        phone: "+1-555-0139"
      }),
      state: "pending_review",
      riskScore: 0.31,
      qualityScore: 0.84
    }
  });

  const supportFollowUpItem = await prisma.proposalItem.create({
    data: {
      tenantId: tenant.id,
      proposalId: proposals[1]!.id,
      operation: "create",
      targetType: "task",
      title: "Confirm export timing in support reply",
      description: "Low-risk follow-up task in the same support thread.",
      patchJson: toJson({
        title: "Confirm onboarding export timing",
        description: "Reply with estimated export timing once approved.",
        ownerUserId: adminUser.id,
        queueId: supportQueue?.id ?? null
      }),
      state: "pending_review",
      riskScore: 0.18,
      qualityScore: 0.87
    }
  });

  const salesTaskItem = await prisma.proposalItem.create({
    data: {
      tenantId: tenant.id,
      proposalId: proposals[2]!.id,
      operation: "create",
      targetType: "task",
      title: "Schedule rollout packaging follow-up",
      description: "Create a sales-owned follow-up for the prospect walkthrough.",
      patchJson: toJson({
        title: "Prepare rollout packaging walkthrough",
        description: "Recommend an owner and send the approved next-step summary.",
        queueId: queues.find((queue) => queue.key === "Sales")?.id ?? null
      }),
      state: "pending_review",
      riskScore: 0.29,
      qualityScore: 0.82
    }
  });

  const draftReplyItem = await prisma.proposalItem.create({
    data: {
      tenantId: tenant.id,
      proposalId: proposals[3]!.id,
      operation: "create",
      targetType: "draft_reply",
      title: "Prepare copy-only renewal contact reply",
      description: "Keep the final message reviewable and copy-only in v1.",
      patchJson: toJson({
        subject: "Renewal contact update",
        bodyText:
          "Copy-only draft: We captured the requested renewal contact change and will confirm once approved."
      }),
      state: "pending_review",
      riskScore: 0.36,
      qualityScore: 0.79
    }
  });

  const leadershipDecisionItem = await prisma.proposalItem.create({
    data: {
      tenantId: tenant.id,
      proposalId: proposals[4]!.id,
      operation: "create",
      targetType: "decision",
      title: "Request leadership clarification",
      description: "Escalate vendor exception for explicit decision-making.",
      patchJson: toJson({
        wording: "Clarify whether the delivery exception is acceptable and what threshold applies."
      }),
      state: "needs_clarification",
      riskScore: 0.76,
      qualityScore: 0.74
    }
  });

  const supportReceipt = await prisma.receipt.create({
    data: {
      tenantId: tenant.id,
      proposalItemId: firstTaskItem.id,
      interactionId: interactions[0]!.id,
      artifactId: artifacts[0]!.id,
      sourceExcerpt: "Need help exporting the onboarding checklist for our new hires.",
      sourceIdentifiersJson: toJson({
        threadId: "thread-1001",
        messageId: "message-1"
      }),
      artifactLink: artifacts[0]!.storageKey,
      threadMetadataJson: toJson({
        mailbox: mailbox.emailAddress
      }),
      messageMetadataJson: toJson({
        from: "avery@prospect.example"
      })
    }
  });

  await Promise.all([
    prisma.receipt.create({
      data: {
        tenantId: tenant.id,
        proposalItemId: profileUpdateItem.id,
        interactionId: interactions[3]!.id,
        artifactId: artifacts[3]!.id,
        sourceExcerpt: "Please switch our renewal contact to Jordan effective this week.",
        sourceIdentifiersJson: toJson({
          threadId: "thread-3000",
          messageId: "message-4"
        }),
        artifactLink: artifacts[3]!.storageKey,
        threadMetadataJson: toJson({
          mailbox: mailbox.emailAddress
        }),
        messageMetadataJson: toJson({
          from: "jordan@client.example"
        })
      }
    }),
    prisma.receipt.create({
      data: {
        tenantId: tenant.id,
        proposalItemId: supportFollowUpItem.id,
        interactionId: interactions[1]!.id,
        artifactId: artifacts[1]!.id,
        sourceExcerpt: "Can you also confirm how quickly the export can be ready?",
        sourceIdentifiersJson: toJson({
          threadId: "thread-1001",
          messageId: "message-2"
        }),
        artifactLink: artifacts[1]!.storageKey,
        threadMetadataJson: toJson({
          mailbox: mailbox.emailAddress
        }),
        messageMetadataJson: toJson({
          from: "avery@prospect.example"
        })
      }
    }),
    prisma.receipt.create({
      data: {
        tenantId: tenant.id,
        proposalItemId: salesTaskItem.id,
        interactionId: interactions[2]!.id,
        artifactId: artifacts[2]!.id,
        sourceExcerpt: "Would someone from your sales team walk us through rollout packaging next week?",
        sourceIdentifiersJson: toJson({
          threadId: "thread-2100",
          messageId: "message-1"
        }),
        artifactLink: artifacts[2]!.storageKey,
        threadMetadataJson: toJson({
          mailbox: mailbox.emailAddress
        }),
        messageMetadataJson: toJson({
          from: "morgan@vendor.example"
        })
      }
    }),
    prisma.receipt.create({
      data: {
        tenantId: tenant.id,
        proposalItemId: draftReplyItem.id,
        interactionId: interactions[3]!.id,
        artifactId: artifacts[3]!.id,
        sourceExcerpt: "Please update our renewal contact and confirm back to us.",
        sourceIdentifiersJson: toJson({
          threadId: "thread-3000",
          messageId: "message-4"
        }),
        artifactLink: artifacts[3]!.storageKey,
        threadMetadataJson: toJson({
          mailbox: mailbox.emailAddress
        }),
        messageMetadataJson: toJson({
          from: "jordan@client.example"
        })
      }
    }),
    prisma.receipt.create({
      data: {
        tenantId: tenant.id,
        proposalItemId: leadershipDecisionItem.id,
        interactionId: interactions[4]!.id,
        artifactId: artifacts[4]!.id,
        sourceExcerpt: "@team need a decision on whether the delivery exception is acceptable.",
        sourceIdentifiersJson: toJson({
          chatId: "chat-880",
          messageId: "message-29"
        }),
        artifactLink: artifacts[4]!.storageKey,
        threadMetadataJson: toJson({
          mode: "mention_only"
        }),
        messageMetadataJson: toJson({
          mentioned: true
        })
      }
    })
  ]);

  await prisma.draftReply.create({
    data: {
      tenantId: tenant.id,
      interactionId: interactions[3]!.id,
      proposalId: proposals[3]!.id,
      createdByUserId: adminUser.id,
      approvalState: "pending_review",
      subject: "Renewal contact update",
      bodyText:
        "Copy-only draft: We updated the proposed renewal contact details and are awaiting approval before recording the change.",
      copyOnlyMode: true
    }
  });

  const historicalApprovedInteraction = await prisma.interaction.create({
    data: {
      tenantId: tenant.id,
      sourceId: source.id,
      mailboxId: mailbox.id,
      queueId: opsQueue?.id ?? null,
      projectId: project.id,
      profileId: profiles[1]!.id,
      inboundEventKey: "email:thread-4100:message-1",
      idempotencyKey: "ingest:email:thread-4100:message-1",
      direction: "inbound",
      status: "approved",
      externalThreadId: "thread-4100",
      externalMessageId: "message-1",
      sourceThreadKey: "thread-4100",
      subject: "Please prepare the operations handoff plan",
      normalizedText:
        "Please prepare the operations handoff plan next week and draft a calm internal response.",
      summary: "Historical approved ops handoff request.",
      sourceReceivedAt: new Date("2026-03-10T14:00:00.000Z"),
      occurredAt: new Date("2026-03-10T14:00:00.000Z"),
      createdAt: new Date("2026-03-10T14:00:00.000Z"),
      sourceIdentifiersJson: toJson({
        threadId: "thread-4100",
        messageId: "message-1"
      }),
      metadataJson: toJson({
        portal: "email",
        mailboxPath: "vault-inbox"
      })
    }
  });

  const historicalApprovedArtifact = await prisma.artifact.create({
    data: {
      tenantId: tenant.id,
      interactionId: historicalApprovedInteraction.id,
      sourceId: source.id,
      mailboxId: mailbox.id,
      kind: "raw_email",
      status: "available",
      storageKey: `demo/${historicalApprovedInteraction.id}/historical-approved.eml`,
      contentType: "message/rfc822",
      fileName: "historical-approved.eml",
      sizeBytes: 2210,
      sourceExcerpt: "Please prepare the operations handoff plan next week.",
      createdAt: new Date("2026-03-10T14:00:00.000Z"),
      metadataJson: toJson({
        seeded: true,
        historical: true
      })
    }
  });

  const historicalApprovedRun = await prisma.processingRun.create({
    data: {
      tenantId: tenant.id,
      sourceId: source.id,
      mailboxId: mailbox.id,
      interactionId: historicalApprovedInteraction.id,
      runType: "proposal_generate",
      status: "succeeded",
      idempotencyKey: `proposal-run:${historicalApprovedInteraction.id}`,
      inputJson: toJson({
        interactionId: historicalApprovedInteraction.id
      }),
      outputJson: toJson({
        seededProposal: true,
        historical: "approved"
      }),
      createdAt: new Date("2026-03-10T14:05:00.000Z"),
      startedAt: new Date("2026-03-10T14:05:00.000Z"),
      finishedAt: new Date("2026-03-10T14:06:00.000Z")
    }
  });

  const historicalApprovedProposal = await prisma.proposal.create({
    data: {
      tenantId: tenant.id,
      interactionId: historicalApprovedInteraction.id,
      originRunId: historicalApprovedRun.id,
      state: "approved",
      summary: "Create an ops handoff task and supply a copy-only internal draft.",
      rationale: "Historical approved demo proposal for telemetry.",
      patchSetJson: toJson({
        seeded: true,
        historical: "approved"
      }),
      riskScore: 0.26,
      qualityScore: 0.86,
      providerKey: "mock-openai-compatible",
      modelKey: "mock-governed-v1",
      createdAt: new Date("2026-03-10T14:06:00.000Z"),
      reviewedByUserId: adminUser.id,
      reviewedAt: new Date("2026-03-10T16:00:00.000Z"),
      decisionSummary: "Approved after light edit."
    }
  });

  const historicalApprovedItem = await prisma.proposalItem.create({
    data: {
      tenantId: tenant.id,
      proposalId: historicalApprovedProposal.id,
      operation: "create",
      targetType: "task",
      title: "Prepare operations handoff plan",
      description: "Approved historical task proposal.",
      patchJson: toJson({
        title: "Prepare operations handoff plan",
        description: "Document handoff expectations and next-week timeline.",
        ownerUserId: adminUser.id,
        queueId: opsQueue?.id ?? null,
        reviewEdits: {
          title: "Prepare revised operations handoff plan"
        }
      }),
      createdAt: new Date("2026-03-10T14:06:00.000Z"),
      state: "approved",
      riskScore: 0.24,
      qualityScore: 0.85
    }
  });

  const historicalApprovedReceipt = await prisma.receipt.create({
    data: {
      tenantId: tenant.id,
      proposalItemId: historicalApprovedItem.id,
      interactionId: historicalApprovedInteraction.id,
      artifactId: historicalApprovedArtifact.id,
      sourceExcerpt: "Please prepare the operations handoff plan next week.",
      sourceIdentifiersJson: toJson({
        threadId: "thread-4100",
        messageId: "message-1"
      }),
      artifactLink: historicalApprovedArtifact.storageKey,
      threadMetadataJson: toJson({
        mailbox: mailbox.emailAddress
      }),
      createdAt: new Date("2026-03-10T14:06:00.000Z"),
      messageMetadataJson: toJson({
        from: "jordan@client.example"
      })
    }
  });

  const historicalApprovedDraftReply = await prisma.draftReply.create({
    data: {
      tenantId: tenant.id,
      interactionId: historicalApprovedInteraction.id,
      proposalId: historicalApprovedProposal.id,
      createdByUserId: adminUser.id,
      approvedByUserId: adminUser.id,
      approvalState: "approved",
      subject: "Operations handoff plan",
      bodyText:
        "Copy-only draft: We captured the handoff plan request and approved the internal follow-up.",
      copyOnlyMode: true,
      createdAt: new Date("2026-03-10T15:00:00.000Z"),
      approvedAt: new Date("2026-03-10T16:00:00.000Z")
    }
  });

  const historicalApprovedTask = await prisma.task.create({
    data: {
      tenantId: tenant.id,
      queueId: opsQueue?.id ?? null,
      projectId: project.id,
      ownerUserId: adminUser.id,
      interactionId: historicalApprovedInteraction.id,
      proposalItemId: historicalApprovedItem.id,
      title: "Prepare revised operations handoff plan",
      description: "Historical approved task used for telemetry baselines.",
      status: "completed",
      priority: "medium",
      createdAt: new Date("2026-03-10T16:00:00.000Z"),
      dueAt: new Date("2026-03-17T14:00:00.000Z"),
      completedAt: new Date("2026-03-12T18:00:00.000Z")
    }
  });

  const historicalRejectedInteraction = await prisma.interaction.create({
    data: {
      tenantId: tenant.id,
      sourceId: source.id,
      mailboxId: mailbox.id,
      queueId: queues.find((queue) => queue.key === "Sales")?.id ?? null,
      projectId: project.id,
      profileId: profiles[0]!.id,
      inboundEventKey: "email:thread-5100:message-1",
      idempotencyKey: "ingest:email:thread-5100:message-1",
      direction: "inbound",
      status: "rejected",
      externalThreadId: "thread-5100",
      externalMessageId: "message-1",
      sourceThreadKey: "thread-5100",
      subject: "FYI only: sales collateral update",
      normalizedText: "FYI only, no action is needed for the sales collateral refresh.",
      summary: "Historical rejected informational sales thread.",
      sourceReceivedAt: new Date("2026-03-11T13:00:00.000Z"),
      occurredAt: new Date("2026-03-11T13:00:00.000Z"),
      createdAt: new Date("2026-03-11T13:00:00.000Z"),
      sourceIdentifiersJson: toJson({
        threadId: "thread-5100",
        messageId: "message-1"
      }),
      metadataJson: toJson({
        portal: "email",
        mailboxPath: "vault-inbox"
      })
    }
  });

  const historicalRejectedRun = await prisma.processingRun.create({
    data: {
      tenantId: tenant.id,
      sourceId: source.id,
      mailboxId: mailbox.id,
      interactionId: historicalRejectedInteraction.id,
      runType: "proposal_generate",
      status: "succeeded",
      idempotencyKey: `proposal-run:${historicalRejectedInteraction.id}`,
      inputJson: toJson({
        interactionId: historicalRejectedInteraction.id
      }),
      outputJson: toJson({
        seededProposal: true,
        historical: "rejected"
      }),
      createdAt: new Date("2026-03-11T13:02:00.000Z"),
      startedAt: new Date("2026-03-11T13:02:00.000Z"),
      finishedAt: new Date("2026-03-11T13:03:00.000Z")
    }
  });

  const historicalRejectedProposal = await prisma.proposal.create({
    data: {
      tenantId: tenant.id,
      interactionId: historicalRejectedInteraction.id,
      originRunId: historicalRejectedRun.id,
      state: "rejected",
      summary: "Ignore recommendation for an FYI-only sales thread.",
      rationale: "Historical rejected demo proposal for telemetry.",
      patchSetJson: toJson({
        seeded: true,
        historical: "rejected"
      }),
      riskScore: 0.18,
      qualityScore: 0.8,
      providerKey: "mock-openai-compatible",
      modelKey: "mock-governed-v1",
      createdAt: new Date("2026-03-11T13:03:00.000Z"),
      reviewedByUserId: adminUser.id,
      reviewedAt: new Date("2026-03-11T14:00:00.000Z"),
      decisionSummary: "Rejected because the thread was informational only."
    }
  });

  const historicalRejectedItem = await prisma.proposalItem.create({
    data: {
      tenantId: tenant.id,
      proposalId: historicalRejectedProposal.id,
      operation: "note",
      targetType: "interaction",
      title: "Recommend no action",
      description: "Historical reject path for telemetry.",
      patchJson: toJson({
        recommendation: "ignore",
        queueId: queues.find((queue) => queue.key === "Sales")?.id ?? null
      }),
      createdAt: new Date("2026-03-11T13:03:00.000Z"),
      state: "rejected",
      riskScore: 0.18,
      qualityScore: 0.8
    }
  });

  await prisma.receipt.create({
    data: {
      tenantId: tenant.id,
      proposalItemId: historicalRejectedItem.id,
      interactionId: historicalRejectedInteraction.id,
      artifactId: null,
      sourceExcerpt: "FYI only, no action is needed.",
      sourceIdentifiersJson: toJson({
        threadId: "thread-5100",
        messageId: "message-1"
      }),
      artifactLink: null,
      threadMetadataJson: toJson({
        mailbox: mailbox.emailAddress
      }),
      createdAt: new Date("2026-03-11T13:03:00.000Z"),
      messageMetadataJson: toJson({
        from: "avery@prospect.example"
      })
    }
  });

  await prisma.memoryCard.create({
    data: {
      tenantId: tenant.id,
      sourceInteractionId: interactions[0]!.id,
      createdByUserId: adminUser.id,
      title: "Support tone preference",
      body: "Keep operational replies concise, source-backed, and approval-first.",
      kind: "operating_preference",
      status: "active",
      curatedOnly: true
    }
  });

  const seededTask = await prisma.task.create({
    data: {
      tenantId: tenant.id,
      queueId: supportQueue?.id ?? null,
      projectId: project.id,
      ownerUserId: adminUser.id,
      interactionId: interactions[0]!.id,
      proposalItemId: firstTaskItem.id,
      title: "Send onboarding export steps",
      description: "Approved demo task linked to the originating interaction and receipt chain.",
      status: "open",
      priority: "high",
      dueAt: new Date(Date.now() + 24 * 60 * 60 * 1000)
    }
  });

  const seededSalesTask = await prisma.task.create({
    data: {
      tenantId: tenant.id,
      queueId: queues.find((queue) => queue.key === "Sales")?.id ?? null,
      projectId: project.id,
      ownerUserId: adminUser.id,
      interactionId: interactions[2]!.id,
      proposalItemId: salesTaskItem.id,
      title: "Prepare rollout packaging walkthrough",
      description: "Personal filtered view should show this for the seeded admin.",
      status: "in_progress",
      priority: "medium",
      dueAt: new Date(Date.now() + 3 * 24 * 60 * 60 * 1000)
    }
  });

  const seededDecision = await prisma.decision.create({
    data: {
      tenantId: tenant.id,
      interactionId: interactions[0]!.id,
      receiptId: supportReceipt.id,
      proposalId: proposals[0]!.id,
      createdByUserId: adminUser.id,
      kind: "note",
      wording: "Provide onboarding export steps and confirm timeline in the approved reply.",
      confidence: 0.86
    }
  });

  await prisma.memoryCard.create({
    data: {
      tenantId: tenant.id,
      sourceInteractionId: interactions[3]!.id,
      createdByUserId: adminUser.id,
      title: "Renewals contact handling",
      body: "Curated summary: contact updates should stay source-backed and approval-first.",
      kind: "playbook",
      status: "active",
      curatedOnly: true
    }
  });

  await prisma.systemSetting.create({
    data: {
      tenantId: tenant.id,
      scope: "tenant",
      key: "business_hours",
      description: "Default business-hours window for digests and follow-up timing.",
      valueJson: toJson({
        timezone: runtime.defaultTimezone,
        weekdays: ["Mon", "Tue", "Wed", "Thu", "Fri"],
        startHour: 8,
        endHour: 18
      })
    }
  });

  await prisma.systemSetting.create({
    data: {
      tenantId: tenant.id,
      scope: "tenant",
      key: "telegram_linked_users",
      description: "Demo linked Telegram users.",
      valueJson: toJson([
        {
          telegramUserId: "tg-1001",
          username: "avery_ops",
          displayName: "Avery Ops",
          linkedUserId: adminUser.id,
          status: "linked",
          notes: "Seeded linked user"
        },
        {
          telegramUserId: "tg-1002",
          username: "jordr",
          displayName: "Jordan Rivera",
          linkedUserId: adminUser.id,
          status: "linked",
          notes: "Seeded linked user"
        }
      ])
    }
  });

  await prisma.systemSetting.create({
    data: {
      tenantId: tenant.id,
      scope: "tenant",
      key: "tenant_preferences",
      description: "Seeded operator preferences for proposal quality and routing.",
      valueJson: toJson(
        createDefaultTenantPreferences(tenant.name, runtime.defaultTimezone) as unknown as Prisma.InputJsonValue
      )
    }
  });

  await prisma.systemSetting.create({
    data: {
      tenantId: tenant.id,
      scope: "tenant",
      key: "tenant_knowledge_base",
      description: "Seeded tenant KB entries for provider context.",
      valueJson: toJson(
        createDefaultKnowledgeBase(tenant.name) as unknown as Prisma.InputJsonValue
      )
    }
  });

  await prisma.systemSetting.create({
    data: {
      tenantId: tenant.id,
      scope: "tenant",
      key: "golden_thread_harness",
      description: "Seeded fixture-set selections for the internal calibration harness.",
      valueJson: toJson({
        enabledFixtureSets: ["email-core", "telegram-core"],
        highlightedCaseIds: [
          "email-support-task",
          "email-leadership-decision",
          "telegram-ops-dm",
          "telegram-leadership-mention"
        ]
      })
    }
  });

  await prisma.systemSetting.create({
    data: {
      tenantId: tenant.id,
      scope: "tenant",
      key: "release_metadata",
      description: "Seeded rollout metadata for internal operator review.",
      valueJson: toJson({
        appVersion: "0.1.0-dev",
        releaseChannel: "alpha",
        rolloutNotes:
          "Demo tenant is on the alpha channel. Approval Inbox batching is considered stable.",
        migrationNotes: [
          "Tenant config changes should be promoted through candidate versions.",
          "Gmail read-only remains disabled until credentials are explicitly configured."
        ],
        updatedAt: new Date().toISOString()
      })
    }
  });

  await prisma.usageMeter.createMany({
    data: [
      {
        tenantId: tenant.id,
        metricKey: "interactions_ingested",
        periodStart: new Date("2026-03-01T00:00:00.000Z"),
        periodEnd: new Date("2026-03-31T23:59:59.999Z"),
        counter: 3n,
        unit: "count"
      },
      {
        tenantId: tenant.id,
        metricKey: "interactions_processed",
        periodStart: new Date("2026-03-01T00:00:00.000Z"),
        periodEnd: new Date("2026-03-31T23:59:59.999Z"),
        counter: 8n,
        unit: "count"
      },
      {
        tenantId: tenant.id,
        metricKey: "proposals_generated",
        periodStart: new Date("2026-03-01T00:00:00.000Z"),
        periodEnd: new Date("2026-03-31T23:59:59.999Z"),
        counter: 7n,
        unit: "count"
      },
      {
        tenantId: tenant.id,
        metricKey: "artifacts_stored",
        periodStart: new Date("2026-03-01T00:00:00.000Z"),
        periodEnd: new Date("2026-03-31T23:59:59.999Z"),
        counter: 9n,
        unit: "count"
      },
      {
        tenantId: tenant.id,
        metricKey: "emails_ingested",
        periodStart: new Date("2026-03-01T00:00:00.000Z"),
        periodEnd: new Date("2026-03-31T23:59:59.999Z"),
        counter: 6n,
        unit: "count"
      },
      {
        tenantId: tenant.id,
        metricKey: "telegram_messages_processed",
        periodStart: new Date("2026-03-01T00:00:00.000Z"),
        periodEnd: new Date("2026-03-31T23:59:59.999Z"),
        counter: 2n,
        unit: "count"
      },
      {
        tenantId: tenant.id,
        metricKey: "model_requests",
        periodStart: new Date("2026-03-01T00:00:00.000Z"),
        periodEnd: new Date("2026-03-31T23:59:59.999Z"),
        counter: 7n,
        unit: "count"
      },
      {
        tenantId: tenant.id,
        metricKey: "model_tokens",
        periodStart: new Date("2026-03-01T00:00:00.000Z"),
        periodEnd: new Date("2026-03-31T23:59:59.999Z"),
        counter: 18420n,
        unit: "tokens"
      },
      {
        tenantId: tenant.id,
        metricKey: "approvals_completed",
        periodStart: new Date("2026-03-01T00:00:00.000Z"),
        periodEnd: new Date("2026-03-31T23:59:59.999Z"),
        counter: 1n,
        unit: "count"
      }
    ]
  });

  await prisma.eventLog.createMany({
    data: [
      {
        tenantId: tenant.id,
        entityType: "interaction",
        entityId: interactions[0]!.id,
        eventType: "interaction.captured",
        actorType: "system",
        payloadJson: toJson({
          inboundEventKey: interactions[0]!.inboundEventKey
        })
      },
      {
        tenantId: tenant.id,
        entityType: "proposal",
        entityId: proposals[0]!.id,
        eventType: "proposal.generated",
        actorType: "provider",
        payloadJson: toJson({
          proposalState: proposals[0]!.state
        })
      },
      {
        tenantId: tenant.id,
        entityType: "proposal",
        entityId: proposals[4]!.id,
        eventType: "proposal.needs_clarification_seeded",
        actorType: "system",
        payloadJson: toJson({
          status: proposals[4]!.state
        })
      },
      {
        tenantId: tenant.id,
        entityType: "task",
        entityId: seededTask.id,
        eventType: "task.seeded",
        actorType: "system",
        payloadJson: toJson({
          queue: "Support"
        })
      },
      {
        tenantId: tenant.id,
        entityType: "task",
        entityId: seededSalesTask.id,
        eventType: "task.seeded",
        actorType: "system",
        payloadJson: toJson({
          queue: "Sales"
        })
      },
      {
        tenantId: tenant.id,
        entityType: "decision",
        entityId: seededDecision.id,
        eventType: "decision.seeded",
        actorType: "system",
        payloadJson: toJson({
          confidence: seededDecision.confidence
        })
      },
      {
        tenantId: tenant.id,
        entityType: "proposal_item",
        entityId: historicalApprovedItem.id,
        eventType: "proposal_item.edited",
        actorType: "user",
        actorUserId: adminUser.id,
        payloadJson: toJson({
          proposalId: historicalApprovedProposal.id,
          finalTitle: historicalApprovedTask.title
        })
      },
      {
        tenantId: tenant.id,
        entityType: "proposal",
        entityId: historicalApprovedProposal.id,
        eventType: "proposal.approve_all",
        actorType: "user",
        actorUserId: adminUser.id,
        payloadJson: toJson({
          proposalState: historicalApprovedProposal.state,
          draftReplyId: historicalApprovedDraftReply.id,
          receiptId: historicalApprovedReceipt.id
        })
      },
      {
        tenantId: tenant.id,
        entityType: "proposal",
        entityId: historicalRejectedProposal.id,
        eventType: "proposal.reject_proposal",
        actorType: "user",
        actorUserId: adminUser.id,
        payloadJson: toJson({
          proposalState: historicalRejectedProposal.state
        })
      }
    ]
  });

  console.log(`[db:seed] seeded tenant ${tenant.slug} with governed demo records.`);
}

main()
  .catch((error: unknown) => {
    console.error("[db:seed] failed", error);
    process.exitCode = 1;
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
