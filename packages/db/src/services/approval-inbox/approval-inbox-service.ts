import type { PrismaClient, ProposalState, QueueKey } from "@prisma/client";
import {
  approvalActionResultSchema,
  approvalActionSchema,
  approvalInboxListItemSchema,
  approvalProposalDetailSchema,
  type ApprovalAction,
  type ApprovalActionResult,
  type ApprovalProposalDetail
} from "@operator-inbox/shared";
import { mapDraftReply } from "../../mappers";
import { createApprovalInboxRepository } from "../../repositories/approval-inbox-repository";
import { createEventLogRepository } from "../../repositories/event-log-repository";
import { createRolloutControlsService } from "../rollout-controls-service";

const LOW_RISK_THRESHOLD = 0.35;
const PATCH_META_KEYS = new Set([
  "category",
  "confidence",
  "rationaleSummary",
  "extractedEntities",
  "riskFlags",
  "generatedAt",
  "reviewEdits",
  "reviewHistory"
]);

function toRecord(value: unknown): Record<string, unknown> {
  return value && typeof value === "object" && !Array.isArray(value)
    ? (value as Record<string, unknown>)
    : {};
}

function getBasePatch(patchJson: unknown) {
  const record = toRecord(patchJson);
  const payload = record.payload;

  if (payload && typeof payload === "object" && !Array.isArray(payload)) {
    return { ...(payload as Record<string, unknown>) };
  }

  const basePatch: Record<string, unknown> = {};

  for (const [key, value] of Object.entries(record)) {
    if (!PATCH_META_KEYS.has(key)) {
      basePatch[key] = value;
    }
  }

  return basePatch;
}

function getReviewEdits(patchJson: unknown) {
  const record = toRecord(patchJson);
  return toRecord(record.reviewEdits);
}

function mergeFinalPatch(patchJson: unknown) {
  return {
    ...getBasePatch(patchJson),
    ...getReviewEdits(patchJson)
  };
}

function riskLevelFromScore(score: number) {
  if (score >= 0.66) {
    return "high" as const;
  }

  if (score >= 0.34) {
    return "medium" as const;
  }

  return "low" as const;
}

function getEditableFields(targetType: string) {
  switch (targetType) {
    case "task":
      return ["title", "description", "ownerUserId", "dueAt", "queueId"];
    case "decision":
      return ["wording"];
    case "profile":
      return ["displayName", "email", "telegramHandle", "phone", "notes"];
    case "draft_reply":
      return ["subject", "bodyText"];
    default:
      return [];
  }
}

function suggestedOwnerFromPatch(patchJson: unknown) {
  const finalPatch = mergeFinalPatch(patchJson);
  const ownerUserId = finalPatch.ownerUserId;
  return typeof ownerUserId === "string" ? ownerUserId : null;
}

function aggregateProposalState(itemStates: ProposalState[]): ProposalState {
  if (itemStates.length === 0) {
    return "pending_review";
  }

  if (itemStates.every((state) => state === "approved")) {
    return "approved";
  }

  if (itemStates.some((state) => state === "needs_clarification")) {
    return "needs_clarification";
  }

  if (itemStates.every((state) => state === "rejected")) {
    return "rejected";
  }

  return "pending_review";
}

function isoString(value: Date) {
  return value.toISOString();
}

function buildListItem(proposal: Awaited<ReturnType<ReturnType<typeof createApprovalInboxRepository>["listQueueProposals"]>>[number]) {
  return approvalInboxListItemSchema.parse({
    proposalId: proposal.id,
    interactionId: proposal.interactionId,
    queue: proposal.interaction.queue?.key ?? "Ops",
    sourceLabel: proposal.interaction.source.displayName,
    sourceKind: proposal.interaction.source.kind,
    status: proposal.state,
    suggestedOwner: suggestedOwnerFromPatch(proposal.items[0]?.patchJson),
    riskLevel: riskLevelFromScore(proposal.riskScore),
    riskScore: proposal.riskScore,
    createdAt: isoString(proposal.createdAt),
    summary: proposal.summary,
    itemCount: proposal.items.length,
    threadKey: proposal.interaction.sourceThreadKey
  });
}

function buildDetail(proposal: NonNullable<Awaited<ReturnType<ReturnType<typeof createApprovalInboxRepository>["getProposalDetail"]>>>) {
  return approvalProposalDetailSchema.parse({
    proposalId: proposal.id,
    interactionId: proposal.interactionId,
    queue: proposal.interaction.queue?.key ?? "Ops",
    queueLabel: proposal.interaction.queue?.name ?? "Ops Queue",
    status: proposal.state,
    sourceLabel: proposal.interaction.source.displayName,
    sourceKind: proposal.interaction.source.kind,
    summary: proposal.summary,
    rationale: proposal.rationale,
    suggestedOwner: suggestedOwnerFromPatch(proposal.items[0]?.patchJson),
    riskLevel: riskLevelFromScore(proposal.riskScore),
    riskScore: proposal.riskScore,
    createdAt: isoString(proposal.createdAt),
    threadKey: proposal.interaction.sourceThreadKey,
    decisionSummary: proposal.decisionSummary,
    clarificationPrompt: typeof toRecord(proposal.patchSetJson).clarificationPrompt === "string"
      ? (toRecord(proposal.patchSetJson).clarificationPrompt as string)
      : null,
    requiredFields: Array.isArray(toRecord(proposal.patchSetJson).requiredFields)
      ? (toRecord(proposal.patchSetJson).requiredFields as string[])
      : [],
    availableOwners: proposal.tenant.memberships.map((membership) => ({
      id: membership.user.id,
      fullName: membership.user.fullName,
      email: membership.user.email
    })),
    availableQueues: proposal.tenant.queues.map((queue) => ({
      id: queue.id,
      key: queue.key,
      name: queue.name
    })),
    items: proposal.items.map((item) => ({
      id: item.id,
      state: item.state,
      targetType: item.targetType,
      operation: item.operation,
      title: item.title,
      description: item.description,
      riskScore: item.riskScore,
      riskLevel: riskLevelFromScore(item.riskScore),
      originalPatch: getBasePatch(item.patchJson),
      finalPatch: mergeFinalPatch(item.patchJson),
      editableFields: getEditableFields(item.targetType),
      rationaleSummary:
        typeof toRecord(item.patchJson).rationaleSummary === "string"
          ? (toRecord(item.patchJson).rationaleSummary as string)
          : null,
      confidence:
        typeof toRecord(item.patchJson).confidence === "number"
          ? (toRecord(item.patchJson).confidence as number)
          : null,
      extractedEntities: Array.isArray(toRecord(item.patchJson).extractedEntities)
        ? (toRecord(item.patchJson).extractedEntities as Array<Record<string, unknown>>)
        : [],
      riskFlags: Array.isArray(toRecord(item.patchJson).riskFlags)
        ? (toRecord(item.patchJson).riskFlags as Array<Record<string, unknown>>)
        : [],
      receipts: item.receipts.map((receipt) => ({
        id: receipt.id,
        sourceExcerpt: receipt.sourceExcerpt,
        artifactLink: receipt.artifactLink,
        sourceIdentifiersJson: toRecord(receipt.sourceIdentifiersJson),
        threadMetadataJson: toRecord(receipt.threadMetadataJson),
        messageMetadataJson: toRecord(receipt.messageMetadataJson)
      }))
    })),
    draftReply: proposal.draftReplies[0] ? mapDraftReply(proposal.draftReplies[0]) : null
  });
}

function buildEditOverlay(action: ApprovalAction) {
  const edit = action.edit;

  if (!edit) {
    return {};
  }

  const overlay: Record<string, unknown> = {};

  for (const [key, value] of Object.entries(edit)) {
    if (key !== "proposalId" && key !== "itemId" && value !== undefined) {
      overlay[key] = value;
    }
  }

  return overlay;
}

export function createApprovalInboxService(prisma: PrismaClient) {
  const repository = createApprovalInboxRepository(prisma);
  const eventLogRepository = createEventLogRepository(prisma);
  const rolloutControls = createRolloutControlsService(prisma);

  async function saveItemEdit(
    proposalId: string,
    itemId: string,
    actorUserId: string | null,
    overlay: Record<string, unknown>
  ) {
    const proposal = await repository.getProposalDetail(proposalId);

    if (!proposal) {
      throw new Error(`Proposal ${proposalId} was not found.`);
    }

    const item = proposal.items.find((candidate) => candidate.id === itemId);

    if (!item) {
      throw new Error(`Proposal item ${itemId} was not found.`);
    }

    const patchJson = {
      ...toRecord(item.patchJson),
      reviewEdits: {
        ...getReviewEdits(item.patchJson),
        ...overlay
      },
      reviewHistory: [
        ...(Array.isArray(toRecord(item.patchJson).reviewHistory)
          ? (toRecord(item.patchJson).reviewHistory as Array<Record<string, unknown>>)
          : []),
        {
          editedAt: new Date().toISOString(),
          editedByUserId: actorUserId,
          overlay
        }
      ]
    };

    await repository.updateProposalItem(itemId, {
      title: typeof overlay.title === "string" ? overlay.title : item.title,
      description:
        typeof overlay.description === "string"
          ? overlay.description
          : overlay.description === null
            ? null
            : item.description,
      patchJson
    });

    await eventLogRepository.append({
      tenantId: proposal.tenantId,
      entityType: "proposal_item",
      entityId: itemId,
      eventType: "proposal_item.edited",
      actorType: actorUserId ? "user" : "system",
      actorUserId,
      payloadJson: {
        proposalId,
        originalPatch: getBasePatch(item.patchJson),
        editedOverlay: overlay,
        finalPatch: mergeFinalPatch(patchJson)
      }
    });
  }

  async function applyApprovedItem(
    detail: ApprovalProposalDetail,
    itemId: string,
    actorUserId: string | null,
    createdRecords: Array<{ type: string; id: string }>
  ) {
    const proposalRecord = await repository.getProposalDetail(detail.proposalId);

    if (!proposalRecord) {
      throw new Error(`Proposal ${detail.proposalId} was not found.`);
    }

    const item = proposalRecord.items.find((candidate) => candidate.id === itemId);

    if (!item) {
      throw new Error(`Proposal item ${itemId} was not found.`);
    }

    const finalPatch = mergeFinalPatch(item.patchJson);
    const firstReceiptId = item.receipts[0]?.id ?? null;
    let createdRecord: { type: string; id: string } | null = null;

    if (item.targetType === "task") {
      if (item.targetId) {
        const updated = await repository.updateTask(item.targetId, {
          queueId: typeof finalPatch.queueId === "string" ? finalPatch.queueId : proposalRecord.interaction.queueId,
          ownerUserId: typeof finalPatch.ownerUserId === "string" ? finalPatch.ownerUserId : null,
          title: typeof finalPatch.title === "string" ? finalPatch.title : item.title,
          description:
            typeof finalPatch.description === "string"
              ? finalPatch.description
              : item.description,
          dueAt:
            typeof finalPatch.dueAt === "string" && finalPatch.dueAt.length > 0
              ? new Date(finalPatch.dueAt)
              : null
        });
        createdRecord = { type: "task", id: updated.id };
      } else {
        const created = await repository.createTask({
          tenantId: proposalRecord.tenantId,
          queueId:
            typeof finalPatch.queueId === "string"
              ? finalPatch.queueId
              : proposalRecord.interaction.queueId,
          projectId: proposalRecord.interaction.projectId,
          ownerUserId: typeof finalPatch.ownerUserId === "string" ? finalPatch.ownerUserId : null,
          interactionId: proposalRecord.interactionId,
          proposalItemId: item.id,
          title: typeof finalPatch.title === "string" ? finalPatch.title : item.title,
          description:
            typeof finalPatch.description === "string"
              ? finalPatch.description
              : item.description,
          dueAt:
            typeof finalPatch.dueAt === "string" && finalPatch.dueAt.length > 0
              ? new Date(finalPatch.dueAt)
              : null
        });
        createdRecord = { type: "task", id: created.id };
      }
    } else if (item.targetType === "decision") {
      if (item.targetId) {
        const updated = await repository.updateDecision(item.targetId, {
          wording: typeof finalPatch.wording === "string" ? finalPatch.wording : item.title,
          confidence:
            typeof toRecord(item.patchJson).confidence === "number"
              ? (toRecord(item.patchJson).confidence as number)
              : 0.7
        });
        createdRecord = { type: "decision", id: updated.id };
      } else {
        const created = await repository.createDecision({
          tenantId: proposalRecord.tenantId,
          interactionId: proposalRecord.interactionId,
          receiptId: firstReceiptId,
          proposalId: proposalRecord.id,
          proposalItemId: item.id,
          createdByUserId: actorUserId,
          wording: typeof finalPatch.wording === "string" ? finalPatch.wording : item.title,
          confidence:
            typeof toRecord(item.patchJson).confidence === "number"
              ? (toRecord(item.patchJson).confidence as number)
              : 0.7
        });
        createdRecord = { type: "decision", id: created.id };
      }
    } else if (item.targetType === "profile") {
      const profileInput = {
        displayName:
          typeof finalPatch.displayName === "string" ? finalPatch.displayName : item.title,
        email: typeof finalPatch.email === "string" ? finalPatch.email : null,
        telegramHandle:
          typeof finalPatch.telegramHandle === "string" ? finalPatch.telegramHandle : null,
        phone: typeof finalPatch.phone === "string" ? finalPatch.phone : null,
        notes: typeof finalPatch.notes === "string" ? finalPatch.notes : null
      };

      if (item.targetId) {
        const updated = await repository.updateProfile(item.targetId, profileInput);
        createdRecord = { type: "profile", id: updated.id };
      } else {
        const created = await repository.createProfile(proposalRecord.tenantId, profileInput);
        createdRecord = { type: "profile", id: created.id };
      }
    } else if (item.targetType === "draft_reply") {
      const existingDraftReply = proposalRecord.draftReplies[0] ?? null;
      const replyInput = {
        subject: typeof finalPatch.subject === "string" ? finalPatch.subject : null,
        bodyText:
          typeof finalPatch.bodyText === "string"
            ? finalPatch.bodyText
            : typeof finalPatch.description === "string"
              ? finalPatch.description
              : item.description ?? "",
        approvedByUserId: actorUserId,
        approvalState: "approved" as const,
        approvedAt: new Date()
      };

      if (existingDraftReply) {
        const updated = await repository.updateDraftReply(existingDraftReply.id, replyInput);
        createdRecord = { type: "draft_reply", id: updated.id };
      } else {
        const created = await repository.createDraftReply({
          tenantId: proposalRecord.tenantId,
          interactionId: proposalRecord.interactionId,
          proposalId: proposalRecord.id,
          approvedByUserId: actorUserId,
          subject: replyInput.subject,
          bodyText: replyInput.bodyText,
          approvalState: "approved",
          copyOnlyMode: true,
          approvedAt: replyInput.approvedAt
        });
        createdRecord = { type: "draft_reply", id: created.id };
      }
    }

    await repository.updateProposalItem(item.id, {
      state: "approved"
    });

    await eventLogRepository.append({
      tenantId: proposalRecord.tenantId,
      entityType: "proposal_item",
      entityId: item.id,
      eventType: "proposal_item.approved",
      actorType: actorUserId ? "user" : "system",
      actorUserId,
      payloadJson: {
        proposalId: proposalRecord.id,
        targetType: item.targetType,
        originalPatch: getBasePatch(item.patchJson),
        finalPatch,
        createdRecord
      }
    });

    if (createdRecord) {
      createdRecords.push(createdRecord);
    }
  }

  return {
    async listQueueProposals(tenantSlug: string, queueKey: QueueKey) {
      const tenant = await repository.getTenantBySlug(tenantSlug);

      if (!tenant) {
        throw new Error(`Tenant ${tenantSlug} was not found.`);
      }

      const proposals = await repository.listQueueProposals(tenant.id, queueKey);
      return proposals.map(buildListItem);
    },

    async getProposalDetail(proposalId: string) {
      const proposal = await repository.getProposalDetail(proposalId);

      if (!proposal) {
        throw new Error(`Proposal ${proposalId} was not found.`);
      }

      return buildDetail(proposal);
    },

    async applyAction(rawAction: ApprovalAction): Promise<ApprovalActionResult> {
      const action = approvalActionSchema.parse(rawAction);
      const proposal = await repository.getProposalDetail(action.proposalId);

      if (!proposal) {
        throw new Error(`Proposal ${action.proposalId} was not found.`);
      }

      const detail = buildDetail(proposal);
      const createdRecords: Array<{ type: string; id: string }> = [];
      const changedItemIds: string[] = [];
      const actorUserId = action.actorUserId ?? null;
      const run = await repository.startApprovalRun({
        tenantId: proposal.tenantId,
        proposalId: proposal.id,
        interactionId: proposal.interactionId,
        actorUserId,
        action: action.action
      });

      try {
        if (action.action === "edit_item") {
          if (!action.itemId) {
            throw new Error("Item edit requires an itemId.");
          }

          const overlay = buildEditOverlay(action);
          await saveItemEdit(action.proposalId, action.itemId, actorUserId, overlay);
          changedItemIds.push(action.itemId);
        } else if (action.action === "approve_item") {
          if (!action.itemId) {
            throw new Error("Approve item requires an itemId.");
          }

          await applyApprovedItem(detail, action.itemId, actorUserId, createdRecords);
          changedItemIds.push(action.itemId);
        } else if (action.action === "approve_all") {
          for (const item of detail.items.filter((candidate) => candidate.state === "pending_review")) {
            await applyApprovedItem(detail, item.id, actorUserId, createdRecords);
            changedItemIds.push(item.id);
          }
        } else if (action.action === "reject_item") {
          if (!action.itemId) {
            throw new Error("Reject item requires an itemId.");
          }

          await repository.updateProposalItem(action.itemId, {
            state: "rejected"
          });
          changedItemIds.push(action.itemId);
          await eventLogRepository.append({
            tenantId: proposal.tenantId,
            entityType: "proposal_item",
            entityId: action.itemId,
            eventType: "proposal_item.rejected",
            actorType: actorUserId ? "user" : "system",
            actorUserId,
            payloadJson: {
              proposalId: proposal.id
            }
          });
        } else if (action.action === "reject_proposal") {
          for (const item of proposal.items.filter((candidate) => candidate.state !== "approved")) {
            await repository.updateProposalItem(item.id, {
              state: "rejected"
            });
            changedItemIds.push(item.id);
          }
        } else if (action.action === "needs_clarification") {
          const patchSetJson = {
            ...toRecord(proposal.patchSetJson),
            clarificationPrompt: action.clarificationPrompt ?? "Need one more precise detail before approval.",
            requiredFields: action.requiredFields,
            clarificationUpdatedAt: new Date().toISOString()
          };

          if (action.itemId) {
            await repository.updateProposalItem(action.itemId, {
              state: "needs_clarification"
            });
            changedItemIds.push(action.itemId);
          } else {
            for (const item of proposal.items.filter((candidate) => candidate.state === "pending_review")) {
              await repository.updateProposalItem(item.id, {
                state: "needs_clarification"
              });
              changedItemIds.push(item.id);
            }
          }

          await repository.updateProposalPatchSet(action.proposalId, patchSetJson, action.decisionSummary ?? proposal.decisionSummary);
        } else if (action.action === "batch_low_risk_thread") {
          const threadKey = proposal.interaction.sourceThreadKey;

          if (!threadKey) {
            throw new Error("Low-risk thread approval requires a thread key.");
          }

          const threadProposals = await prisma.proposal.findMany({
            where: {
              tenantId: proposal.tenantId,
              state: "pending_review",
              deletedAt: null,
              interaction: {
                sourceThreadKey: threadKey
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
                },
                include: {
                  receipts: true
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
                    }
                  }
                }
              }
            }
          });

          for (const threadProposal of threadProposals) {
            const threadDetail = buildDetail(threadProposal);

            for (const item of threadDetail.items.filter((candidate) => candidate.state === "pending_review" && candidate.riskScore <= LOW_RISK_THRESHOLD)) {
              await applyApprovedItem(threadDetail, item.id, actorUserId, createdRecords);
              changedItemIds.push(item.id);
            }
          }
        } else if (action.action === "batch_except_profile_updates") {
          for (const item of detail.items.filter((candidate) => candidate.state === "pending_review" && candidate.targetType !== "profile")) {
            await applyApprovedItem(detail, item.id, actorUserId, createdRecords);
            changedItemIds.push(item.id);
          }
        } else if (action.action === "assign_owner_and_approve") {
          if (!action.assignOwnerUserId) {
            throw new Error("Assign owner batch action requires assignOwnerUserId.");
          }

          for (const item of proposal.items.filter((candidate) => candidate.state === "pending_review" && candidate.targetType === "task")) {
            await saveItemEdit(action.proposalId, item.id, actorUserId, {
              ownerUserId: action.assignOwnerUserId
            });
          }

          const refreshed = await this.getProposalDetail(action.proposalId);

          for (const item of refreshed.items.filter((candidate) => candidate.state === "pending_review")) {
            await applyApprovedItem(refreshed, item.id, actorUserId, createdRecords);
            changedItemIds.push(item.id);
          }
        }

        const refreshedProposal = await repository.getProposalDetail(action.proposalId);

        if (!refreshedProposal) {
          throw new Error(`Proposal ${action.proposalId} was not found after action.`);
        }

        const nextProposalState =
          action.action === "reject_proposal"
            ? "rejected"
            : action.action === "needs_clarification"
              ? "needs_clarification"
              : aggregateProposalState(refreshedProposal.items.map((item) => item.state));

        await repository.updateProposalState(
          action.proposalId,
          nextProposalState,
          actorUserId,
          action.decisionSummary ?? refreshedProposal.decisionSummary
        );
        await repository.updateInteractionStatus(proposal.interactionId, nextProposalState === "approved" ? "approved" : nextProposalState === "rejected" ? "rejected" : nextProposalState === "needs_clarification" ? "needs_clarification" : "proposed");

        if (nextProposalState === "approved") {
          await rolloutControls.recordUsage(proposal.tenantId, [
            {
              metricKey: "approvals_completed",
              amount: 1
            }
          ]);
        }

        await eventLogRepository.append({
          tenantId: proposal.tenantId,
          entityType: "proposal",
          entityId: proposal.id,
          eventType: `proposal.${action.action}`,
          actorType: actorUserId ? "user" : "system",
          actorUserId,
          payloadJson: {
            changedItemIds,
            createdRecords,
            nextProposalState
          }
        });

        await repository.finishApprovalRun(run.id, "succeeded", {
          changedItemIds,
          createdRecords,
          proposalState: nextProposalState
        });

        return approvalActionResultSchema.parse({
          ok: true,
          proposalId: proposal.id,
          proposalState: nextProposalState,
          changedItemIds,
          createdRecords,
          message: `Applied ${action.action.replace(/_/g, " ")} to proposal ${proposal.id}.`
        });
      } catch (error) {
        await repository.finishApprovalRun(
          run.id,
          "failed",
          {
            proposalId: proposal.id
          },
          error instanceof Error ? error.message : "Approval action failed."
        );

        throw error;
      }
    }
  };
}
