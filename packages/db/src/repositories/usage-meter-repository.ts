import type { PrismaClient } from "@prisma/client";
import type { UsageMeter } from "@operator-inbox/shared";
import { mapUsageMeter } from "../mappers";

function getMonthlyPeriod(referenceDate: Date) {
  const periodStart = new Date(Date.UTC(referenceDate.getUTCFullYear(), referenceDate.getUTCMonth(), 1));
  const periodEnd = new Date(
    Date.UTC(referenceDate.getUTCFullYear(), referenceDate.getUTCMonth() + 1, 0, 23, 59, 59, 999)
  );

  return {
    periodStart,
    periodEnd
  };
}

export function createUsageMeterRepository(prisma: PrismaClient) {
  return {
    getMonthlyPeriod,

    async increment(
      tenantId: string,
      metricKey:
        | "interactions_ingested"
        | "interactions_processed"
        | "proposals_generated"
        | "proposal_items_generated"
        | "approvals_completed"
        | "artifacts_stored"
        | "emails_ingested"
        | "telegram_messages_processed"
        | "model_tokens"
        | "model_requests",
      amount: number,
      unit = "count",
      referenceDate = new Date()
    ): Promise<UsageMeter> {
      const { periodStart, periodEnd } = getMonthlyPeriod(referenceDate);
      const meter = await prisma.usageMeter.upsert({
        where: {
          tenantId_metricKey_periodStart_periodEnd: {
            tenantId,
            metricKey,
            periodStart,
            periodEnd
          }
        },
        update: {
          counter: {
            increment: BigInt(amount)
          },
          unit
        },
        create: {
          tenantId,
          metricKey,
          periodStart,
          periodEnd,
          counter: BigInt(amount),
          unit
        }
      });

      return mapUsageMeter(meter);
    },

    async listForPeriod(tenantId: string, referenceDate = new Date()): Promise<UsageMeter[]> {
      const { periodStart, periodEnd } = getMonthlyPeriod(referenceDate);
      const meters = await prisma.usageMeter.findMany({
        where: {
          tenantId,
          periodStart,
          periodEnd
        },
        orderBy: {
          metricKey: "asc"
        }
      });

      return meters.map(mapUsageMeter);
    }
  };
}
