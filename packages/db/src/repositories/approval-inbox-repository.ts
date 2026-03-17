import type { Prisma, PrismaClient, ProposalState, QueueKey } from "@prisma/client";

type ApprovalInboxDbClient = PrismaClient | Prisma.TransactionClient;

function toJson(value: Record<string, unknown> | Array<unknown>): Prisma.InputJsonValue {
  return value as Prisma.InputJsonValue;
}

export function createApprovalInboxRepository(prisma: ApprovalInboxDbClient) {
  return {
    async getTenantBySlug(slug: string) {
      return prisma.tenant.findUnique({
        where: { slug }
      });
    },

    async listQueueProposals(tenantId: string, queueKey: QueueKey) {
      return prisma.proposal.findMany({
        where: {
          tenantId,
          deletedAt: null,
          state: {
            in: ["pending_review", "needs_clarification"]
          },
          interaction: {
            deletedAt: null,
            queue: {
              key: queueKey
            }
          }
        },
        include: {
          interaction: {
            include: {
              queue: true,
              source: true
            }
          },
          items: {
            where: {
              deletedAt: null
            }
          }
        },
        orderBy: {
          createdAt: "desc"
        }
      });
    },

    async getProposalDetail(proposalId: string) {
      return prisma.proposal.findUnique({
        where: {
          id: proposalId
        },
        include: {
          interaction: {
            include: {
              queue: true,
              source: true
            }
          },
          items: {
            where: {
              deletedAt: null
            },
            include: {
              receipts: {
                orderBy: {
                  createdAt: "asc"
                }
              }
            },
            orderBy: {
              createdAt: "asc"
            }
          },
          draftReplies: {
            where: {
              deletedAt: null
            },
            orderBy: {
              createdAt: "desc"
            },
            take: 1
          },
          tenant: {
            include: {
              memberships: {
                where: {
                  deletedAt: null
                },
                include: {
                  user: true
                }
              },
              queues: {
                where: {
                  deletedAt: null
                },
                orderBy: {
                  name: "asc"
                }
              }
            }
          }
        }
      });
    },

    async updateProposalPatchSet(
      proposalId: string,
      patchSetJson: Record<string, unknown>,
      decisionSummary?: string | null
    ) {
      return prisma.proposal.update({
        where: { id: proposalId },
        data: {
          patchSetJson: toJson(patchSetJson),
          decisionSummary: decisionSummary ?? null
        }
      });
    },

    async updateProposalState(
      proposalId: string,
      state: ProposalState,
      reviewedByUserId?: string | null,
      decisionSummary?: string | null
    ) {
      return prisma.proposal.update({
        where: { id: proposalId },
        data: {
          state,
          reviewedByUserId: reviewedByUserId ?? null,
          reviewedAt: new Date(),
          decisionSummary: decisionSummary ?? null
        }
      });
    },

    async updateProposalItem(
      itemId: string,
      data: {
        title?: string;
        description?: string | null;
        state?: ProposalState;
        targetId?: string | null;
        patchJson?: Record<string, unknown>;
      }
    ) {
      const updateData: Prisma.ProposalItemUncheckedUpdateInput = {};

      if (data.title !== undefined) {
        updateData.title = data.title;
      }

      if (data.description !== undefined) {
        updateData.description = data.description;
      }

      if (data.state !== undefined) {
        updateData.state = data.state;
      }

      if (data.targetId !== undefined) {
        updateData.targetId = data.targetId;
      }

      if (data.patchJson !== undefined) {
        updateData.patchJson = toJson(data.patchJson);
      }

      return prisma.proposalItem.update({
        where: { id: itemId },
        data: updateData
      });
    },

    async createTask(input: {
      tenantId: string;
      queueId?: string | null;
      projectId?: string | null;
      ownerUserId?: string | null;
      interactionId?: string | null;
      proposalItemId: string;
      title: string;
      description?: string | null;
      dueAt?: Date | null;
    }) {
      return prisma.task.create({
        data: {
          tenantId: input.tenantId,
          queueId: input.queueId ?? null,
          projectId: input.projectId ?? null,
          ownerUserId: input.ownerUserId ?? null,
          interactionId: input.interactionId ?? null,
          proposalItemId: input.proposalItemId,
          title: input.title,
          description: input.description ?? null,
          dueAt: input.dueAt ?? null
        }
      });
    },

    async updateTask(taskId: string, input: {
      queueId?: string | null;
      ownerUserId?: string | null;
      title?: string;
      description?: string | null;
      dueAt?: Date | null;
    }) {
      const data: Prisma.TaskUncheckedUpdateInput = {};

      if (input.queueId !== undefined) {
        data.queueId = input.queueId;
      }

      if (input.ownerUserId !== undefined) {
        data.ownerUserId = input.ownerUserId;
      }

      if (input.title !== undefined) {
        data.title = input.title;
      }

      if (input.description !== undefined) {
        data.description = input.description;
      }

      if (input.dueAt !== undefined) {
        data.dueAt = input.dueAt;
      }

      return prisma.task.update({
        where: { id: taskId },
        data
      });
    },

    async createDecision(input: {
      tenantId: string;
      interactionId?: string | null;
      receiptId?: string | null;
      proposalId?: string | null;
      proposalItemId?: string | null;
      createdByUserId?: string | null;
      wording: string;
      confidence: number;
    }) {
      return prisma.decision.create({
        data: {
          tenantId: input.tenantId,
          interactionId: input.interactionId ?? null,
          receiptId: input.receiptId ?? null,
          proposalId: input.proposalId ?? null,
          proposalItemId: input.proposalItemId ?? null,
          createdByUserId: input.createdByUserId ?? null,
          kind: "note",
          wording: input.wording,
          confidence: input.confidence
        }
      });
    },

    async updateDecision(decisionId: string, input: { wording?: string; confidence?: number }) {
      const data: Prisma.DecisionUncheckedUpdateInput = {};

      if (input.wording !== undefined) {
        data.wording = input.wording;
      }

      if (input.confidence !== undefined) {
        data.confidence = input.confidence;
      }

      return prisma.decision.update({
        where: { id: decisionId },
        data
      });
    },

    async updateProfile(profileId: string, input: {
      displayName?: string;
      email?: string | null;
      telegramHandle?: string | null;
      phone?: string | null;
      notes?: string | null;
    }) {
      const data: Prisma.ProfileUncheckedUpdateInput = {};

      if (input.displayName !== undefined) {
        data.displayName = input.displayName;
      }

      if (input.email !== undefined) {
        data.email = input.email;
      }

      if (input.telegramHandle !== undefined) {
        data.telegramHandle = input.telegramHandle;
      }

      if (input.phone !== undefined) {
        data.phone = input.phone;
      }

      if (input.notes !== undefined) {
        data.notes = input.notes;
      }

      return prisma.profile.update({
        where: { id: profileId },
        data
      });
    },

    async createProfile(tenantId: string, input: {
      displayName: string;
      email?: string | null;
      telegramHandle?: string | null;
      phone?: string | null;
      notes?: string | null;
      metadataJson?: Record<string, unknown>;
    }) {
      return prisma.profile.create({
        data: {
          tenantId,
          displayName: input.displayName,
          email: input.email ?? null,
          telegramHandle: input.telegramHandle ?? null,
          phone: input.phone ?? null,
          notes: input.notes ?? null,
          metadataJson: toJson(input.metadataJson ?? {})
        }
      });
    },

    async updateDraftReply(draftReplyId: string, input: {
      subject?: string | null;
      bodyText?: string;
      approvedByUserId?: string | null;
      approvalState?: "draft" | "pending_review" | "approved" | "rejected" | "needs_clarification";
      approvedAt?: Date | null;
    }) {
      const data: Prisma.DraftReplyUncheckedUpdateInput = {};

      if (input.subject !== undefined) {
        data.subject = input.subject;
      }

      if (input.bodyText !== undefined) {
        data.bodyText = input.bodyText;
      }

      if (input.approvedByUserId !== undefined) {
        data.approvedByUserId = input.approvedByUserId;
      }

      if (input.approvalState !== undefined) {
        data.approvalState = input.approvalState;
      }

      if (input.approvedAt !== undefined) {
        data.approvedAt = input.approvedAt;
      }

      return prisma.draftReply.update({
        where: { id: draftReplyId },
        data
      });
    },

    async createDraftReply(input: {
      tenantId: string;
      interactionId: string;
      proposalId: string;
      createdByUserId?: string | null;
      approvedByUserId?: string | null;
      subject?: string | null;
      bodyText: string;
      approvalState: "draft" | "pending_review" | "approved" | "rejected" | "needs_clarification";
      copyOnlyMode?: boolean;
      approvedAt?: Date | null;
    }) {
      return prisma.draftReply.create({
        data: {
          tenantId: input.tenantId,
          interactionId: input.interactionId,
          proposalId: input.proposalId,
          createdByUserId: input.createdByUserId ?? null,
          approvedByUserId: input.approvedByUserId ?? null,
          subject: input.subject ?? null,
          bodyText: input.bodyText,
          approvalState: input.approvalState,
          copyOnlyMode: input.copyOnlyMode ?? true,
          approvedAt: input.approvedAt ?? null
        }
      });
    },

    async updateInteractionStatus(interactionId: string, status: "captured" | "proposed" | "approved" | "rejected" | "needs_clarification" | "archived") {
      return prisma.interaction.update({
        where: { id: interactionId },
        data: {
          status
        }
      });
    },

    async findTaskByProposalItemId(proposalItemId: string) {
      return prisma.task.findFirst({
        where: {
          proposalItemId,
          deletedAt: null
        }
      });
    },

    async findDecisionByProposalItemId(proposalItemId: string) {
      return prisma.decision.findFirst({
        where: {
          proposalItemId,
          deletedAt: null
        }
      });
    },

    async findDraftReplyByProposalId(proposalId: string) {
      return prisma.draftReply.findFirst({
        where: {
          proposalId,
          deletedAt: null
        },
        orderBy: {
          createdAt: "desc"
        }
      });
    },

    async findApprovalRunByIdempotencyKey(tenantId: string, idempotencyKey: string) {
      return prisma.processingRun.findUnique({
        where: {
          tenantId_idempotencyKey: {
            tenantId,
            idempotencyKey
          }
        }
      });
    },

    async startApprovalRun(input: {
      tenantId: string;
      proposalId: string;
      interactionId: string;
      actorUserId?: string | null;
      action: string;
      idempotencyKey: string;
    }) {
      return prisma.processingRun.create({
        data: {
          tenantId: input.tenantId,
          interactionId: input.interactionId,
          proposalId: input.proposalId,
          runType: "approval_apply",
          status: "running",
          idempotencyKey: input.idempotencyKey,
          inputJson: toJson({
            actorUserId: input.actorUserId ?? null,
            action: input.action
          }),
          outputJson: toJson({}),
          startedAt: new Date()
        }
      });
    },

    async restartApprovalRun(runId: string) {
      return prisma.processingRun.update({
        where: {
          id: runId
        },
        data: {
          status: "running",
          attempt: {
            increment: 1
          },
          errorCode: null,
          errorMessage: null,
          startedAt: new Date(),
          finishedAt: null
        }
      });
    },

    async finishApprovalRun(runId: string, status: "succeeded" | "failed", outputJson: Record<string, unknown>, errorMessage?: string) {
      return prisma.processingRun.update({
        where: { id: runId },
        data: {
          status,
          outputJson: toJson(outputJson),
          errorMessage: errorMessage ?? null,
          finishedAt: new Date()
        }
      });
    }
  };
}
