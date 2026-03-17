import type { Prisma, PrismaClient } from "@prisma/client";
import type { EventLog } from "@operator-inbox/shared";
import { mapEventLog } from "../mappers";

type EventLogDbClient = PrismaClient | Prisma.TransactionClient;

type AppendEventInput = {
  tenantId: string;
  entityType: string;
  entityId: string;
  eventType: string;
  actorType: "system" | "user" | "provider";
  actorUserId?: string | null;
  payloadJson?: Record<string, unknown>;
};

export function createEventLogRepository(prisma: EventLogDbClient) {
  const toJson = (value: Record<string, unknown>): Prisma.InputJsonValue =>
    value as Prisma.InputJsonValue;

  return {
    async append(input: AppendEventInput): Promise<EventLog> {
      const eventLog = await prisma.eventLog.create({
        data: {
          tenantId: input.tenantId,
          entityType: input.entityType,
          entityId: input.entityId,
          eventType: input.eventType,
          actorType: input.actorType,
          actorUserId: input.actorUserId ?? null,
          payloadJson: toJson(input.payloadJson ?? {})
        }
      });

      return mapEventLog(eventLog);
    }
  };
}
