import type { Prisma, PrismaClient } from "@prisma/client";
import type { Source } from "@operator-inbox/shared";
import { mapSource } from "../mappers";

export function createSourceRepository(prisma: PrismaClient) {
  const toJson = (value: Record<string, unknown> | Array<unknown>): Prisma.InputJsonValue =>
    value as Prisma.InputJsonValue;

  return {
    async listTelegramSourcesForTenant(tenantId: string): Promise<Source[]> {
      const sources = await prisma.source.findMany({
        where: {
          tenantId,
          kind: "telegram",
          deletedAt: null
        },
        orderBy: {
          createdAt: "asc"
        }
      });

      return sources.map(mapSource);
    },

    async findTelegramSourceByChatThread(
      tenantId: string,
      chatId: string,
      threadId?: string | null
    ): Promise<Source | null> {
      const sources = await prisma.source.findMany({
        where: {
          tenantId,
          kind: "telegram",
          deletedAt: null
        }
      });

      const matched = sources.find((source) => {
        const config =
          source.configJson && typeof source.configJson === "object"
            ? (source.configJson as Record<string, unknown>)
            : {};

        const sourceChatId = String(config.chatId ?? "");
        const sourceThreadId = config.threadId ? String(config.threadId) : null;

        if (!sourceChatId || sourceChatId !== chatId) {
          return false;
        }

        return (sourceThreadId ?? null) === (threadId ?? null);
      });

      return matched ? mapSource(matched) : null;
    },

    async updateTelegramSource(
      sourceId: string,
      input: {
        queueId?: string | null;
        mode: Source["mode"];
        status: Source["status"];
        displayName: string;
        allowedUserIdsJson: string[];
        configJson: Record<string, unknown>;
      }
    ): Promise<Source> {
      const source = await prisma.source.update({
        where: {
          id: sourceId
        },
        data: {
          queueId: input.queueId ?? null,
          mode: input.mode,
          status: input.status,
          displayName: input.displayName,
          allowedUserIdsJson: toJson(input.allowedUserIdsJson),
          configJson: toJson(input.configJson)
        }
      });

      return mapSource(source);
    }
  };
}
