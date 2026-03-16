import type { Prisma, PrismaClient } from "@prisma/client";
import type { Interaction } from "@operator-inbox/shared";
import { mapInteraction } from "../mappers";

type CreateInteractionInput = {
  tenantId: string;
  sourceId: string;
  mailboxId?: string | null;
  queueId?: string | null;
  projectId?: string | null;
  profileId?: string | null;
  inboundEventKey: string;
  idempotencyKey: string;
  externalThreadId?: string | null;
  externalMessageId?: string | null;
  sourceThreadKey?: string | null;
  subject?: string | null;
  normalizedText?: string | null;
  summary?: string | null;
  sourceReceivedAt?: Date | null;
  occurredAt?: Date | null;
  sourceIdentifiersJson: Record<string, unknown>;
  metadataJson?: Record<string, unknown>;
};

export function createInteractionRepository(prisma: PrismaClient) {
  const toJson = (value: Record<string, unknown>): Prisma.InputJsonValue =>
    value as Prisma.InputJsonValue;

  return {
    async findByInboundEventKey(tenantId: string, inboundEventKey: string): Promise<Interaction | null> {
      const interaction = await prisma.interaction.findUnique({
        where: {
          tenantId_inboundEventKey: {
            tenantId,
            inboundEventKey
          }
        }
      });

      return interaction ? mapInteraction(interaction) : null;
    },

    async findByIdempotencyKey(tenantId: string, idempotencyKey: string): Promise<Interaction | null> {
      const interaction = await prisma.interaction.findUnique({
        where: {
          tenantId_idempotencyKey: {
            tenantId,
            idempotencyKey
          }
        }
      });

      return interaction ? mapInteraction(interaction) : null;
    },

    async createNormalizedInteraction(input: CreateInteractionInput): Promise<Interaction> {
      const interaction = await prisma.interaction.create({
        data: {
          ...input,
          direction: "inbound",
          status: "captured",
          sourceIdentifiersJson: toJson(input.sourceIdentifiersJson),
          metadataJson: toJson(input.metadataJson ?? {}),
          sourceReceivedAt: input.sourceReceivedAt ?? null,
          occurredAt: input.occurredAt ?? null
        }
      });

      return mapInteraction(interaction);
    },

    async listRecentForTenant(tenantId: string, take = 20): Promise<Interaction[]> {
      const interactions = await prisma.interaction.findMany({
        where: {
          tenantId,
          deletedAt: null
        },
        orderBy: {
          createdAt: "desc"
        },
        take
      });

      return interactions.map(mapInteraction);
    },

    async getById(interactionId: string): Promise<Interaction | null> {
      const interaction = await prisma.interaction.findUnique({
        where: {
          id: interactionId
        }
      });

      return interaction ? mapInteraction(interaction) : null;
    }
  };
}
