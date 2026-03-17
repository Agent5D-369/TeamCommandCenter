import type { PrismaClient, QueueKey } from "@prisma/client";

const QUEUES: QueueKey[] = ["Support", "Sales", "Ops", "Leadership"];

function toRecord(value: unknown) {
  return value && typeof value === "object" && !Array.isArray(value)
    ? (value as Record<string, unknown>)
    : {};
}

export function createObservabilityService(prisma: PrismaClient) {
  return {
    async getDashboard(tenantSlug: string) {
      const tenant = await prisma.tenant.findUnique({
        where: {
          slug: tenantSlug
        }
      });

      if (!tenant) {
        throw new Error(`Tenant ${tenantSlug} was not found.`);
      }

      const [recentInboundEvents, failedJobs, recentProposalGeneration, recentApprovals, proposals, tasks] =
        await Promise.all([
          prisma.eventLog.findMany({
            where: {
              tenantId: tenant.id,
              eventType: {
                in: ["interaction.email_captured", "interaction.telegram_captured"]
              }
            },
            orderBy: {
              occurredAt: "desc"
            },
            take: 12
          }),
          prisma.processingRun.findMany({
            where: {
              tenantId: tenant.id,
              status: "failed"
            },
            include: {
              source: true,
              mailbox: true,
              interaction: true,
              proposal: true
            },
            orderBy: {
              createdAt: "desc"
            },
            take: 20
          }),
          prisma.processingRun.findMany({
            where: {
              tenantId: tenant.id,
              runType: "proposal_generate"
            },
            include: {
              interaction: true,
              proposal: true
            },
            orderBy: {
              createdAt: "desc"
            },
            take: 12
          }),
          prisma.eventLog.findMany({
            where: {
              tenantId: tenant.id,
              eventType: "proposal_item.approved"
            },
            orderBy: {
              occurredAt: "desc"
            },
            take: 12
          }),
          prisma.proposal.findMany({
            where: {
              tenantId: tenant.id,
              deletedAt: null
            },
            include: {
              interaction: {
                include: {
                  queue: true
                }
              }
            }
          }),
          prisma.task.findMany({
            where: {
              tenantId: tenant.id,
              deletedAt: null
            },
            include: {
              queue: true
            }
          })
        ]);

      const queueDepth = QUEUES.map((queue) => ({
        queue,
        pendingProposals: proposals.filter(
          (proposal) =>
            proposal.interaction.queue?.key === queue &&
            (proposal.state === "pending_review" || proposal.state === "needs_clarification")
        ).length,
        openTasks: tasks.filter(
          (task) => task.queue?.key === queue && task.status !== "completed" && task.status !== "canceled"
        ).length
      }));

      return {
        tenantSlug,
        generatedAt: new Date().toISOString(),
        recentInboundEvents: recentInboundEvents.map((event) => ({
          id: event.id,
          eventType: event.eventType,
          entityType: event.entityType,
          entityId: event.entityId,
          occurredAt: event.occurredAt.toISOString(),
          payload: toRecord(event.payloadJson)
        })),
        failedJobs: failedJobs.map((run) => ({
          id: run.id,
          runType: run.runType,
          status: run.status,
          errorCode: run.errorCode,
          errorMessage: run.errorMessage,
          createdAt: run.createdAt.toISOString(),
          sourceLabel: run.source?.displayName ?? run.mailbox?.name ?? "Unknown source",
          interactionId: run.interactionId,
          proposalId: run.proposalId,
          idempotencyKey: run.idempotencyKey
        })),
        queueDepth,
        recentProposalGeneration: recentProposalGeneration.map((run) => ({
          id: run.id,
          status: run.status,
          createdAt: run.createdAt.toISOString(),
          interactionId: run.interactionId,
          proposalId: run.proposalId,
          errorMessage: run.errorMessage
        })),
        recentApprovals: recentApprovals.map((event) => ({
          id: event.id,
          entityId: event.entityId,
          occurredAt: event.occurredAt.toISOString(),
          actorUserId: event.actorUserId,
          payload: toRecord(event.payloadJson)
        }))
      };
    },

    async getDeadLetter(tenantSlug: string) {
      const dashboard = await this.getDashboard(tenantSlug);
      return dashboard.failedJobs;
    },

    async getTrash(tenantSlug: string) {
      const tenant = await prisma.tenant.findUnique({
        where: {
          slug: tenantSlug
        }
      });

      if (!tenant) {
        throw new Error(`Tenant ${tenantSlug} was not found.`);
      }

      const [tasks, profiles, proposals, draftReplies] = await Promise.all([
        prisma.task.findMany({
          where: {
            tenantId: tenant.id,
            deletedAt: {
              not: null
            }
          },
          orderBy: {
            deletedAt: "desc"
          },
          take: 20
        }),
        prisma.profile.findMany({
          where: {
            tenantId: tenant.id,
            deletedAt: {
              not: null
            }
          },
          orderBy: {
            deletedAt: "desc"
          },
          take: 20
        }),
        prisma.proposal.findMany({
          where: {
            tenantId: tenant.id,
            deletedAt: {
              not: null
            }
          },
          orderBy: {
            deletedAt: "desc"
          },
          take: 20
        }),
        prisma.draftReply.findMany({
          where: {
            tenantId: tenant.id,
            deletedAt: {
              not: null
            }
          },
          orderBy: {
            deletedAt: "desc"
          },
          take: 20
        })
      ]);

      return {
        tenantSlug,
        tasks,
        profiles,
        proposals,
        draftReplies
      };
    }
  };
}
