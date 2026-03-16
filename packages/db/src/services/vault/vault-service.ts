/* eslint-disable @typescript-eslint/no-explicit-any */
import type { Prisma, PrismaClient, QueueKey } from "@prisma/client";
import {
  personalVaultViewSchema,
  vaultDecisionViewSchema,
  vaultInteractionListItemSchema,
  vaultProfileDetailSchema,
  vaultProfileListItemSchema,
  vaultSearchResponseSchema,
  vaultTaskViewSchema,
  type MemoryCardStub
} from "@operator-inbox/shared";

function toRecord(value: unknown): Record<string, unknown> {
  return value && typeof value === "object" && !Array.isArray(value)
    ? (value as Record<string, unknown>)
    : {};
}

function formatNullableDate(value: Date | null | undefined) {
  return value ? value.toISOString() : null;
}

function buildReceiptChain(
  receipts: Array<{
    id: string;
    sourceExcerpt: string | null;
    artifactLink: string | null;
    sourceIdentifiersJson: Prisma.JsonValue;
  }>
) {
  return receipts.map((receipt) => ({
    receiptId: receipt.id,
    sourceExcerpt: receipt.sourceExcerpt,
    artifactLink: receipt.artifactLink,
    sourceIdentifiersJson: toRecord(receipt.sourceIdentifiersJson)
  }));
}

async function getTenantAndViewer(prisma: PrismaClient, tenantSlug: string, viewerEmail?: string) {
  const tenant = await prisma.tenant.findUnique({
    where: { slug: tenantSlug }
  });

  if (!tenant) {
    throw new Error(`Tenant ${tenantSlug} was not found.`);
  }

  if (!viewerEmail) {
    return { tenant, viewer: null, allowedQueues: null as QueueKey[] | null };
  }

  const membership = await prisma.membership.findFirst({
    where: {
      tenantId: tenant.id,
      deletedAt: null,
      user: {
        email: viewerEmail,
        deletedAt: null
      }
    },
    include: {
      user: true
    }
  });

  const queueScope = membership ? toRecord(membership.queueScopeJson) : {};
  const allow = Array.isArray(queueScope.allow)
    ? queueScope.allow.filter((value): value is QueueKey => typeof value === "string")
    : [];

  return {
    tenant,
    viewer: membership?.user ?? null,
    allowedQueues: allow.length > 0 ? allow : null
  };
}

function queueWhereClause(allowedQueues: QueueKey[] | null, requestedQueue?: string): Prisma.QueueWhereInput | undefined {
  if (requestedQueue) {
    if (allowedQueues && !allowedQueues.includes(requestedQueue as QueueKey)) {
      return { id: "__none__" };
    }

    return { key: requestedQueue as QueueKey };
  }

  return allowedQueues ? { key: { in: allowedQueues } } : undefined;
}

export function createVaultService(prisma: PrismaClient) {
  return {
    async listTasks(input: {
      tenantSlug: string;
      viewerEmail?: string | undefined;
      queue?: string | undefined;
      ownerEmail?: string | undefined;
      due?: "overdue" | "today" | "upcoming" | "none" | undefined;
      status?: string | undefined;
      source?: "email" | "telegram" | undefined;
    }) {
      const { tenant, allowedQueues } = await getTenantAndViewer(prisma, input.tenantSlug, input.viewerEmail);
      const queueClause = queueWhereClause(allowedQueues, input.queue);
      const now = new Date();
      const todayStart = new Date(now);
      todayStart.setHours(0, 0, 0, 0);
      const todayEnd = new Date(now);
      todayEnd.setHours(23, 59, 59, 999);
      const dueFilter =
        input.due === "overdue"
          ? { lt: now }
          : input.due === "today"
            ? { gte: todayStart, lte: todayEnd }
            : input.due === "upcoming"
              ? { gt: todayEnd }
              : input.due === "none"
                ? null
                : undefined;

      const taskWhere = {
        tenantId: tenant.id,
        deletedAt: null,
        ...(input.status ? { status: input.status as Prisma.EnumTaskStatusFilter["equals"] } : {}),
        ...(input.ownerEmail ? { owner: { email: input.ownerEmail } } : {}),
        ...(dueFilter !== undefined ? { dueAt: dueFilter } : {}),
        ...(queueClause ? { queue: queueClause } : {}),
        ...(input.source
          ? { interaction: { source: { kind: input.source } } }
          : allowedQueues
            ? { interaction: { queue: { key: { in: allowedQueues } } } }
            : {})
      } as Prisma.TaskWhereInput;

      const tasks = (await prisma.task.findMany({
        where: taskWhere,
        include: {
          queue: true,
          owner: true,
          project: true,
          interaction: { include: { source: true } },
          proposalItem: { include: { receipts: true } }
        },
        orderBy: [{ dueAt: "asc" }, { createdAt: "desc" }]
      })) as Array<any>;

      return tasks.map((task) =>
        vaultTaskViewSchema.parse({
          id: task.id,
          title: task.title,
          description: task.description,
          status: task.status,
          priority: task.priority,
          queueKey: task.queue?.key ?? null,
          queueName: task.queue?.name ?? null,
          ownerName: task.owner?.fullName ?? null,
          ownerEmail: task.owner?.email ?? null,
          dueAt: formatNullableDate(task.dueAt),
          sourceKind: task.interaction?.source.kind ?? null,
          sourceLabel: task.interaction?.source.displayName ?? null,
          projectName: task.project?.name ?? "Ops Inbox",
          interactionId: task.interactionId,
          interactionSubject: task.interaction?.subject ?? null,
          proposalItemId: task.proposalItemId,
          receiptChain: buildReceiptChain(task.proposalItem?.receipts ?? [])
        })
      );
    },

    async listDecisions(input: {
      tenantSlug: string;
      viewerEmail?: string | undefined;
      queue?: string | undefined;
    }) {
      const { tenant, allowedQueues } = await getTenantAndViewer(prisma, input.tenantSlug, input.viewerEmail);
      const queueClause = queueWhereClause(allowedQueues, input.queue);
      const decisionWhere = {
        tenantId: tenant.id,
        deletedAt: null,
        ...(queueClause
          ? { interaction: { queue: queueClause } }
          : allowedQueues
            ? { interaction: { queue: { key: { in: allowedQueues } } } }
            : {})
      } as Prisma.DecisionWhereInput;
      const decisions = (await prisma.decision.findMany({
        where: decisionWhere,
        include: {
          interaction: { include: { queue: true, source: true } },
          receipt: true,
          proposal: { include: { reviewedByUser: true } }
        },
        orderBy: { createdAt: "desc" }
      })) as Array<any>;

      return decisions.map((decision) =>
        vaultDecisionViewSchema.parse({
          id: decision.id,
          wording: decision.wording,
          confidence: decision.confidence,
          createdAt: decision.createdAt.toISOString(),
          queueKey: decision.interaction?.queue?.key ?? null,
          queueName: decision.interaction?.queue?.name ?? null,
          interactionId: decision.interactionId,
          interactionSubject: decision.interaction?.subject ?? null,
          sourceKind: decision.interaction?.source.kind ?? null,
          sourceLabel: decision.interaction?.source.displayName ?? null,
          approvalState: decision.proposal?.state ?? null,
          proposalId: decision.proposalId,
          approvedByName: decision.proposal?.reviewedByUser?.fullName ?? null,
          receipt: decision.receipt
            ? {
                receiptId: decision.receipt.id,
                sourceExcerpt: decision.receipt.sourceExcerpt,
                artifactLink: decision.receipt.artifactLink,
                sourceIdentifiersJson: toRecord(decision.receipt.sourceIdentifiersJson)
              }
            : null
        })
      );
    },

    async listInteractions(input: { tenantSlug: string; viewerEmail?: string | undefined }) {
      const { tenant, allowedQueues } = await getTenantAndViewer(prisma, input.tenantSlug, input.viewerEmail);
      const interactionWhere = {
        tenantId: tenant.id,
        deletedAt: null,
        ...(allowedQueues ? { queue: { key: { in: allowedQueues } } } : {})
      } as Prisma.InteractionWhereInput;
      const interactions = (await prisma.interaction.findMany({
        where: interactionWhere,
        include: {
          queue: true,
          source: true,
          profile: true,
          artifacts: { where: { deletedAt: null } }
        },
        orderBy: { createdAt: "desc" }
      })) as Array<any>;

      return interactions.map((interaction) =>
        vaultInteractionListItemSchema.parse({
          id: interaction.id,
          subject: interaction.subject,
          status: interaction.status,
          queueName: interaction.queue?.name ?? null,
          profileName: interaction.profile?.displayName ?? null,
          sourceKind: interaction.source.kind,
          sourceLabel: interaction.source.displayName,
          sourceReceivedAt: formatNullableDate(interaction.sourceReceivedAt),
          artifactCount: interaction.artifacts.length,
          normalizedText: interaction.normalizedText
        })
      );
    },

    async createCuratedMemoryCard(input: {
      tenantSlug: string;
      title: string;
      body: string;
      kind: "operating_preference" | "fact" | "playbook" | "sizzle";
      sourceInteractionId?: string;
      createdByEmail?: string;
    }) {
      const { tenant, viewer } = await getTenantAndViewer(prisma, input.tenantSlug, input.createdByEmail);
      return prisma.memoryCard.create({
        data: {
          tenantId: tenant.id,
          sourceInteractionId: input.sourceInteractionId ?? null,
          createdByUserId: viewer?.id ?? null,
          title: input.title,
          body: input.body,
          kind: input.kind,
          curatedOnly: true,
          status: "active"
        }
      });
    },

    async listProfiles(input: { tenantSlug: string; viewerEmail?: string | undefined; q?: string | undefined }) {
      const { tenant, allowedQueues } = await getTenantAndViewer(prisma, input.tenantSlug, input.viewerEmail);
      const profileWhere = {
        tenantId: tenant.id,
        deletedAt: null,
        ...(input.q
          ? {
              OR: [
                { displayName: { contains: input.q, mode: "insensitive" } },
                { email: { contains: input.q, mode: "insensitive" } },
                { telegramHandle: { contains: input.q, mode: "insensitive" } }
              ]
            }
          : {})
      } as Prisma.ProfileWhereInput;
      const profiles = (await prisma.profile.findMany({
        where: profileWhere,
        include: {
          interactions: {
            where: {
              deletedAt: null,
              ...(allowedQueues ? { queue: { key: { in: allowedQueues } } } : {})
            },
            include: {
              artifacts: { where: { deletedAt: null } }
            }
          }
        },
        orderBy: { displayName: "asc" }
      })) as Array<any>;

      return await Promise.all(
        profiles.map(async (profile) => {
          const interactionIds = profile.interactions.map((interaction: any) => interaction.id);
          const [openTaskCount, decisionCount, memoryCardCount, mergeSuggestionCount] = await Promise.all([
            prisma.task.count({
              where: {
                tenantId: tenant.id,
                deletedAt: null,
                status: { in: ["open", "in_progress", "blocked"] },
                interactionId: {
                  in: interactionIds.length > 0 ? interactionIds : ["__none__"]
                }
              }
            }),
            prisma.decision.count({
              where: {
                tenantId: tenant.id,
                deletedAt: null,
                interactionId: {
                  in: interactionIds.length > 0 ? interactionIds : ["__none__"]
                }
              }
            }),
            prisma.memoryCard.count({
              where: {
                tenantId: tenant.id,
                deletedAt: null,
                sourceInteractionId: {
                  in: interactionIds.length > 0 ? interactionIds : ["__none__"]
                }
              }
            }),
            prisma.profile.count({
              where: {
                tenantId: tenant.id,
                deletedAt: null,
                id: { not: profile.id },
                OR: [
                  profile.email
                    ? {
                        email: {
                          contains: profile.email.split("@")[0] ?? profile.email,
                          mode: "insensitive"
                        }
                      }
                    : undefined,
                  profile.telegramHandle ? { telegramHandle: profile.telegramHandle } : undefined,
                  {
                    displayName: {
                      contains: profile.displayName.split(" ")[0] ?? profile.displayName,
                      mode: "insensitive"
                    }
                  }
                ].filter(Boolean) as Prisma.ProfileWhereInput[]
              }
            })
          ]);

          return vaultProfileListItemSchema.parse({
            id: profile.id,
            displayName: profile.displayName,
            email: profile.email,
            telegramHandle: profile.telegramHandle,
            openTaskCount,
            decisionCount,
            interactionCount: profile.interactions.length,
            artifactCount: profile.interactions.reduce(
              (count: number, interaction: any) => count + interaction.artifacts.length,
              0
            ),
            memoryCardCount,
            mergeSuggestionCount
          });
        })
      );
    },

    async getProfileDetail(input: { tenantSlug: string; profileId: string; viewerEmail?: string | undefined }) {
      const { tenant, allowedQueues } = await getTenantAndViewer(prisma, input.tenantSlug, input.viewerEmail);
      const profile = (await prisma.profile.findFirst({
        where: {
          tenantId: tenant.id,
          id: input.profileId,
          deletedAt: null
        },
        include: {
          interactions: {
            where: {
              deletedAt: null,
              ...(allowedQueues ? { queue: { key: { in: allowedQueues } } } : {})
            },
            include: {
              queue: true,
              source: true,
              artifacts: { where: { deletedAt: null } }
            },
            orderBy: { createdAt: "desc" }
          }
        }
      })) as any;

      if (!profile) {
        throw new Error(`Profile ${input.profileId} was not found.`);
      }

      const interactionIds = profile.interactions.map((interaction: any) => interaction.id);
      const [tasks, decisions, memoryCards, mergeCandidates] = await Promise.all([
        prisma.task.findMany({
          where: {
            tenantId: tenant.id,
            deletedAt: null,
            interactionId: {
              in: interactionIds.length > 0 ? interactionIds : ["__none__"]
            },
            status: { in: ["open", "in_progress", "blocked"] }
          },
          include: {
            queue: true,
            owner: true,
            project: true,
            interaction: { include: { source: true } },
            proposalItem: { include: { receipts: true } }
          },
          orderBy: { createdAt: "desc" }
        }) as Promise<Array<any>>,
        prisma.decision.findMany({
          where: {
            tenantId: tenant.id,
            deletedAt: null,
            interactionId: {
              in: interactionIds.length > 0 ? interactionIds : ["__none__"]
            }
          },
          include: {
            interaction: { include: { queue: true, source: true } },
            proposal: { include: { reviewedByUser: true } },
            receipt: true
          },
          orderBy: { createdAt: "desc" }
        }) as Promise<Array<any>>,
        prisma.memoryCard.findMany({
          where: {
            tenantId: tenant.id,
            deletedAt: null,
            sourceInteractionId: {
              in: interactionIds.length > 0 ? interactionIds : ["__none__"]
            }
          },
          orderBy: { createdAt: "desc" }
        }) as Promise<Array<any>>,
        prisma.profile.findMany({
          where: {
            tenantId: tenant.id,
            deletedAt: null,
            id: { not: profile.id },
            OR: [
              profile.telegramHandle ? { telegramHandle: profile.telegramHandle } : undefined,
              profile.email
                ? {
                    email: {
                      contains: profile.email.split("@")[0] ?? profile.email,
                      mode: "insensitive"
                    }
                  }
                : undefined,
              {
                displayName: {
                  contains: profile.displayName.split(" ")[0] ?? profile.displayName,
                  mode: "insensitive"
                }
              }
            ].filter(Boolean) as Prisma.ProfileWhereInput[]
          },
          take: 3
        }) as Promise<Array<any>>
      ]);

      const memoryCardStub =
        profile.interactions.length > 0
          ? ({
              title: `${profile.displayName} operating summary`,
              body: `Curated summary stub: ${profile.displayName} is linked to ${profile.interactions.length} captured interaction(s). Review recent requests before saving a memory card.`,
              kind: "fact",
              status: "stub"
            } satisfies MemoryCardStub)
          : null;

      return vaultProfileDetailSchema.parse({
        id: profile.id,
        displayName: profile.displayName,
        email: profile.email,
        telegramHandle: profile.telegramHandle,
        phone: profile.phone,
        notes: profile.notes,
        interactions: profile.interactions.map((interaction: any) => ({
          id: interaction.id,
          subject: interaction.subject,
          status: interaction.status,
          queueName: interaction.queue?.name ?? null,
          sourceKind: interaction.source.kind,
          sourceLabel: interaction.source.displayName,
          occurredAt: formatNullableDate(interaction.occurredAt)
        })),
        openTasks: tasks.map((task) => ({
          id: task.id,
          title: task.title,
          description: task.description,
          status: task.status,
          priority: task.priority,
          queueKey: task.queue?.key ?? null,
          queueName: task.queue?.name ?? null,
          ownerName: task.owner?.fullName ?? null,
          ownerEmail: task.owner?.email ?? null,
          dueAt: formatNullableDate(task.dueAt),
          sourceKind: task.interaction?.source.kind ?? null,
          sourceLabel: task.interaction?.source.displayName ?? null,
          projectName: task.project?.name ?? "Ops Inbox",
          interactionId: task.interactionId,
          interactionSubject: task.interaction?.subject ?? null,
          proposalItemId: task.proposalItemId,
          receiptChain: buildReceiptChain(task.proposalItem?.receipts ?? [])
        })),
        decisions: decisions.map((decision) => ({
          id: decision.id,
          wording: decision.wording,
          confidence: decision.confidence,
          createdAt: decision.createdAt.toISOString(),
          queueKey: decision.interaction?.queue?.key ?? null,
          queueName: decision.interaction?.queue?.name ?? null,
          interactionId: decision.interactionId,
          interactionSubject: decision.interaction?.subject ?? null,
          sourceKind: decision.interaction?.source.kind ?? null,
          sourceLabel: decision.interaction?.source.displayName ?? null,
          approvalState: decision.proposal?.state ?? null,
          proposalId: decision.proposalId,
          approvedByName: decision.proposal?.reviewedByUser?.fullName ?? null,
          receipt: decision.receipt
            ? {
                receiptId: decision.receipt.id,
                sourceExcerpt: decision.receipt.sourceExcerpt,
                artifactLink: decision.receipt.artifactLink,
                sourceIdentifiersJson: toRecord(decision.receipt.sourceIdentifiersJson)
              }
            : null
        })),
        artifacts: profile.interactions.flatMap((interaction: any) =>
          interaction.artifacts.map((artifact: any) => ({
            id: artifact.id,
            kind: artifact.kind,
            fileName: artifact.fileName,
            storageKey: artifact.storageKey,
            sourceExcerpt: artifact.sourceExcerpt
          }))
        ),
        memoryCards: memoryCards.map((memoryCard) => ({
          id: memoryCard.id,
          title: memoryCard.title,
          body: memoryCard.body,
          kind: memoryCard.kind,
          createdAt: memoryCard.createdAt.toISOString()
        })),
        mergeSuggestions: mergeCandidates.map((candidate) => ({
          profileId: candidate.id,
          displayName: candidate.displayName,
          reason:
            candidate.telegramHandle && candidate.telegramHandle === profile.telegramHandle
              ? "Matching Telegram handle"
              : candidate.email && profile.email && candidate.email.includes(profile.email.split("@")[0] ?? "")
                ? "Similar email identifier"
                : "Similar display name"
        })),
        memoryCardStub
      });
    },

    async search(input: {
      tenantSlug: string;
      viewerEmail?: string | undefined;
      q: string;
      kind?: "all" | "profile" | "project" | "interaction" | "task" | "decision" | "artifact" | "receipt" | undefined;
    }) {
      const { tenant, allowedQueues } = await getTenantAndViewer(prisma, input.tenantSlug, input.viewerEmail);
      const query = input.q.trim();

      if (!query) {
        return vaultSearchResponseSchema.parse({ query, results: [] });
      }

      const kinds =
        input.kind && input.kind !== "all"
          ? [input.kind]
          : ["profile", "project", "interaction", "task", "decision", "artifact", "receipt"];
      const results: Array<Record<string, unknown>> = [];

      if (kinds.includes("profile")) {
        const profiles = await prisma.profile.findMany({
          where: {
            tenantId: tenant.id,
            deletedAt: null,
            OR: [
              { displayName: { contains: query, mode: "insensitive" } },
              { email: { contains: query, mode: "insensitive" } },
              { telegramHandle: { contains: query, mode: "insensitive" } }
            ]
          },
          take: 8
        });
        results.push(
          ...profiles.map((profile) => ({
            kind: "profile",
            id: profile.id,
            title: profile.displayName,
            subtitle: profile.email ?? profile.telegramHandle ?? null,
            snippet: profile.notes ?? null,
            href: `/profiles/${profile.id}?tenant=${input.tenantSlug}`,
            queueName: null,
            restricted: false
          }))
        );
      }

      if (kinds.includes("project")) {
        const projects = await prisma.project.findMany({
          where: {
            tenantId: tenant.id,
            deletedAt: null,
            OR: [
              { name: { contains: query, mode: "insensitive" } },
              { slug: { contains: query, mode: "insensitive" } },
              { description: { contains: query, mode: "insensitive" } }
            ]
          },
          include: { queue: true },
          take: 8
        });
        results.push(
          ...projects.map((project) => ({
            kind: "project",
            id: project.id,
            title: project.name,
            subtitle: project.slug,
            snippet: project.description,
            href: `/tasks?tenant=${input.tenantSlug}&project=${project.slug}`,
            queueName: project.queue?.name ?? null,
            restricted: false
          }))
        );
      }

      if (kinds.includes("interaction")) {
        const interactionSearchWhere: Prisma.InteractionWhereInput = {
          tenantId: tenant.id,
          deletedAt: null,
          ...(allowedQueues ? { queue: { key: { in: allowedQueues } } } : {}),
          OR: [
            { subject: { contains: query, mode: "insensitive" } },
            { normalizedText: { contains: query, mode: "insensitive" } }
          ]
        };
        const interactions = (await prisma.interaction.findMany({
          where: interactionSearchWhere,
          include: { queue: true },
          take: 8
        })) as Array<any>;
        results.push(
          ...interactions.map((interaction) => ({
            kind: "interaction",
            id: interaction.id,
            title: interaction.subject ?? "(no subject)",
            subtitle: interaction.status,
            snippet: interaction.normalizedText,
            href: `/interactions/${interaction.id}?tenant=${input.tenantSlug}`,
            queueName: interaction.queue?.name ?? null,
            restricted: false
          }))
        );
      }

      if (kinds.includes("task")) {
        const taskSearchWhere: Prisma.TaskWhereInput = {
          tenantId: tenant.id,
          deletedAt: null,
          ...(allowedQueues ? { queue: { key: { in: allowedQueues } } } : {}),
          OR: [
            { title: { contains: query, mode: "insensitive" } },
            { description: { contains: query, mode: "insensitive" } }
          ]
        };
        const tasks = (await prisma.task.findMany({
          where: taskSearchWhere,
          include: { queue: true },
          take: 8
        })) as Array<any>;
        results.push(
          ...tasks.map((task) => ({
            kind: "task",
            id: task.id,
            title: task.title,
            subtitle: task.status,
            snippet: task.description,
            href: `/tasks?tenant=${input.tenantSlug}&task=${task.id}`,
            queueName: task.queue?.name ?? null,
            restricted: false
          }))
        );
      }

      if (kinds.includes("decision")) {
        const decisionSearchWhere: Prisma.DecisionWhereInput = {
          tenantId: tenant.id,
          deletedAt: null,
          ...(allowedQueues ? { interaction: { queue: { key: { in: allowedQueues } } } } : {}),
          wording: { contains: query, mode: "insensitive" }
        };
        const decisions = (await prisma.decision.findMany({
          where: decisionSearchWhere,
          include: {
            interaction: { include: { queue: true } }
          },
          take: 8
        })) as Array<any>;
        results.push(
          ...decisions.map((decision) => ({
            kind: "decision",
            id: decision.id,
            title: decision.wording,
            subtitle: decision.kind,
            snippet: `Confidence ${decision.confidence.toFixed(2)}`,
            href: `/decisions?tenant=${input.tenantSlug}&decision=${decision.id}`,
            queueName: decision.interaction?.queue?.name ?? null,
            restricted: false
          }))
        );
      }

      if (kinds.includes("artifact")) {
        const artifactSearchWhere: Prisma.ArtifactWhereInput = {
          tenantId: tenant.id,
          deletedAt: null,
          ...(allowedQueues ? { interaction: { queue: { key: { in: allowedQueues } } } } : {}),
          OR: [
            { fileName: { contains: query, mode: "insensitive" } },
            { storageKey: { contains: query, mode: "insensitive" } },
            { sourceExcerpt: { contains: query, mode: "insensitive" } },
            { transcriptText: { contains: query, mode: "insensitive" } }
          ]
        };
        const artifacts = (await prisma.artifact.findMany({
          where: artifactSearchWhere,
          include: {
            interaction: { include: { queue: true } }
          },
          take: 8
        })) as Array<any>;
        results.push(
          ...artifacts.map((artifact) => ({
            kind: "artifact",
            id: artifact.id,
            title: artifact.fileName ?? artifact.kind,
            subtitle: artifact.kind,
            snippet: artifact.sourceExcerpt ?? artifact.storageKey,
            href: artifact.interactionId
              ? `/interactions/${artifact.interactionId}?tenant=${input.tenantSlug}`
              : `/search?tenant=${input.tenantSlug}&q=${encodeURIComponent(query)}`,
            queueName: artifact.interaction?.queue?.name ?? null,
            restricted: false
          }))
        );
      }

      if (kinds.includes("receipt")) {
        const receiptSearchWhere: Prisma.ReceiptWhereInput = {
          tenantId: tenant.id,
          ...(allowedQueues ? { interaction: { queue: { key: { in: allowedQueues } } } } : {}),
          OR: [
            { sourceExcerpt: { contains: query, mode: "insensitive" } },
            { artifactLink: { contains: query, mode: "insensitive" } }
          ]
        };
        const receipts = (await prisma.receipt.findMany({
          where: receiptSearchWhere,
          include: {
            proposalItem: {
              include: {
                proposal: {
                  include: {
                    interaction: { include: { queue: true } }
                  }
                }
              }
            }
          },
          take: 8
        })) as Array<any>;
        results.push(
          ...receipts.map((receipt) => ({
            kind: "receipt",
            id: receipt.id,
            title: receipt.sourceExcerpt ?? "Receipt evidence",
            subtitle: receipt.artifactLink ?? null,
            snippet: JSON.stringify(toRecord(receipt.sourceIdentifiersJson)),
            href: `/approval-inbox/${receipt.proposalItem.proposalId}?tenant=${input.tenantSlug}`,
            queueName: receipt.proposalItem.proposal.interaction.queue?.name ?? null,
            restricted: false
          }))
        );
      }

      return vaultSearchResponseSchema.parse({ query, results });
    },

    async getPersonalView(input: { tenantSlug: string; viewerEmail: string | undefined }) {
      const { tenant, viewer, allowedQueues } = await getTenantAndViewer(prisma, input.tenantSlug, input.viewerEmail);

      if (!viewer) {
        throw new Error(`Viewer ${input.viewerEmail} is not linked to tenant ${input.tenantSlug}.`);
      }

      const [assignedTasks, approvalInboxItems] = await Promise.all([
        this.listTasks({
          tenantSlug: input.tenantSlug,
          ...(input.viewerEmail ? { viewerEmail: input.viewerEmail } : {}),
          ownerEmail: input.viewerEmail
        }),
        prisma.proposal.findMany({
          where: {
            tenantId: tenant.id,
            deletedAt: null,
            state: "pending_review",
            ...(allowedQueues ? { interaction: { queue: { key: { in: allowedQueues } } } } : {})
          },
          include: {
            interaction: { include: { queue: true } }
          },
          orderBy: { createdAt: "desc" },
          take: 10
        }) as Promise<Array<any>>
      ]);

      return personalVaultViewSchema.parse({
        viewerName: viewer.fullName,
        viewerEmail: viewer.email,
        allowedQueues: allowedQueues ?? ["Support", "Sales", "Ops", "Leadership"],
        assignedTasks,
        approvalInboxItems: approvalInboxItems.map((proposal) => ({
          proposalId: proposal.id,
          summary: proposal.summary,
          queueKey: proposal.interaction.queue?.key ?? "Ops",
          riskScore: proposal.riskScore,
          suggestedOwner: null,
          href: `/approval-inbox/${proposal.id}?tenant=${input.tenantSlug}`
        }))
      });
    }
  };
}
