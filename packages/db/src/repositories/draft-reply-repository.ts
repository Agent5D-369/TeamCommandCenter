import type { PrismaClient } from "@prisma/client";
import type { DraftReply } from "@operator-inbox/shared";
import { mapDraftReply } from "../mappers";

type CreateDraftReplyInput = {
  tenantId: string;
  interactionId: string;
  proposalId?: string | null;
  subject?: string | null;
  bodyText: string;
  copyOnlyMode?: boolean;
};

export function createDraftReplyRepository(prisma: PrismaClient) {
  return {
    async createPendingReview(input: CreateDraftReplyInput): Promise<DraftReply> {
      const draftReply = await prisma.draftReply.create({
        data: {
          tenantId: input.tenantId,
          interactionId: input.interactionId,
          proposalId: input.proposalId ?? null,
          approvalState: "pending_review",
          subject: input.subject ?? null,
          bodyText: input.bodyText,
          copyOnlyMode: input.copyOnlyMode ?? true
        }
      });

      return mapDraftReply(draftReply);
    }
  };
}
