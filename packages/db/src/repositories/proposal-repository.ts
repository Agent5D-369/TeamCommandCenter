import type { Prisma, PrismaClient } from "@prisma/client";
import type { Proposal, ProposalState, Receipt } from "@operator-inbox/shared";
import { mapProposal, mapReceipt } from "../mappers";

type CreateProposalItemInput = {
  category?: string;
  operation:
    | "create"
    | "update"
    | "delete"
    | "link"
    | "unlink"
    | "note";
  targetType:
    | "tenant_config"
    | "feature_flag"
    | "queue"
    | "source"
    | "mailbox"
    | "profile"
    | "project"
    | "interaction"
    | "artifact"
    | "proposal"
    | "task"
    | "decision"
    | "draft_reply"
    | "memory_card"
    | "system_setting";
  targetId?: string | null;
  title: string;
  description?: string | null;
  patchJson: Record<string, unknown>;
  state?: ProposalState;
  riskScore?: number;
  qualityScore?: number;
  confidence?: number;
  rationaleSummary?: string | null;
  extractedEntities?: Array<Record<string, unknown>>;
  riskFlags?: Array<Record<string, unknown>>;
  generatedAt?: string;
  receipts: Array<{
    interactionId?: string | null;
    artifactId?: string | null;
    sourceExcerpt?: string | null;
    sourceIdentifiersJson: Record<string, unknown>;
    artifactLink?: string | null;
    threadMetadataJson?: Record<string, unknown>;
    messageMetadataJson?: Record<string, unknown>;
  }>;
};

type CreateProposalPatchSetInput = {
  tenantId: string;
  interactionId: string;
  originRunId?: string | null;
  summary: string;
  rationale?: string | null;
  patchSetJson: Record<string, unknown>;
  riskScore?: number;
  qualityScore?: number;
  confidence?: number;
  extractedEntities?: Array<Record<string, unknown>>;
  riskReasons?: Array<Record<string, unknown>>;
  generatedAt?: string;
  providerKey?: string | null;
  modelKey?: string | null;
  items: CreateProposalItemInput[];
};

export function createProposalRepository(prisma: PrismaClient) {
  const toJson = (value: Record<string, unknown>): Prisma.InputJsonValue =>
    value as Prisma.InputJsonValue;

  return {
    async createProposalPatchSet(input: CreateProposalPatchSetInput): Promise<Proposal> {
      const proposal = await prisma.proposal.create({
        data: {
          tenantId: input.tenantId,
          interactionId: input.interactionId,
          originRunId: input.originRunId ?? null,
          state: "pending_review",
          summary: input.summary,
          rationale: input.rationale ?? null,
          patchSetJson: toJson({
            ...input.patchSetJson,
            confidence: input.confidence ?? null,
            extractedEntities: input.extractedEntities ?? [],
            riskReasons: input.riskReasons ?? [],
            generatedAt: input.generatedAt ?? new Date().toISOString()
          }),
          riskScore: input.riskScore ?? 0,
          qualityScore: input.qualityScore ?? 0,
          providerKey: input.providerKey ?? null,
          modelKey: input.modelKey ?? null
        }
      });

      for (const item of input.items) {
        const proposalItem = await prisma.proposalItem.create({
          data: {
            tenantId: input.tenantId,
            proposalId: proposal.id,
            operation: item.operation,
            targetType: item.targetType,
            targetId: item.targetId ?? null,
            title: item.title,
            description: item.description ?? null,
            patchJson: toJson({
              category: item.category ?? null,
              ...item.patchJson,
              confidence: item.confidence ?? null,
              rationaleSummary: item.rationaleSummary ?? null,
              extractedEntities: item.extractedEntities ?? [],
              riskFlags: item.riskFlags ?? [],
              generatedAt: item.generatedAt ?? new Date().toISOString()
            }),
            state: item.state ?? "pending_review",
            riskScore: item.riskScore ?? 0,
            qualityScore: item.qualityScore ?? 0
          }
        });

        for (const receipt of item.receipts) {
          await prisma.receipt.create({
            data: {
              tenantId: input.tenantId,
              proposalItemId: proposalItem.id,
              interactionId: receipt.interactionId ?? null,
              artifactId: receipt.artifactId ?? null,
              sourceExcerpt: receipt.sourceExcerpt ?? null,
              sourceIdentifiersJson: toJson(receipt.sourceIdentifiersJson),
              artifactLink: receipt.artifactLink ?? null,
              threadMetadataJson: toJson(receipt.threadMetadataJson ?? {}),
              messageMetadataJson: toJson(receipt.messageMetadataJson ?? {})
            }
          });
        }
      }

      return mapProposal(proposal);
    },

    async listPendingApproval(tenantId: string): Promise<Proposal[]> {
      const proposals = await prisma.proposal.findMany({
        where: {
          tenantId,
          state: "pending_review",
          deletedAt: null
        },
        orderBy: {
          createdAt: "desc"
        }
      });

      return proposals.map(mapProposal);
    },

    async recordReviewState(
      proposalId: string,
      state: ProposalState,
      reviewedByUserId?: string | null,
      decisionSummary?: string | null
    ): Promise<Proposal> {
      const data: Prisma.ProposalUncheckedUpdateInput = {
        state,
        reviewedByUserId: reviewedByUserId ?? null,
        reviewedAt: new Date(),
        decisionSummary: decisionSummary ?? null
      };

      const proposal = await prisma.proposal.update({
        where: { id: proposalId },
        data
      });

      return mapProposal(proposal);
    },

    async listReceiptsForProposal(proposalId: string): Promise<Receipt[]> {
      const receipts = await prisma.receipt.findMany({
        where: {
          proposalItem: {
            proposalId
          }
        },
        orderBy: {
          createdAt: "asc"
        }
      });

      return receipts.map(mapReceipt);
    }
  };
}
