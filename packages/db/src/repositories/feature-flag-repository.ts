import type { Prisma, PrismaClient } from "@prisma/client";
import type { FeatureFlag, ReleaseChannel } from "@operator-inbox/shared";
import { mapFeatureFlag } from "../mappers";

export function createFeatureFlagRepository(prisma: PrismaClient) {
  const toJson = (value: Record<string, unknown>): Prisma.InputJsonValue =>
    value as Prisma.InputJsonValue;

  return {
    async listForTenant(tenantId: string): Promise<FeatureFlag[]> {
      const flags = await prisma.featureFlag.findMany({
        where: {
          tenantId,
          deletedAt: null
        },
        orderBy: {
          key: "asc"
        }
      });

      return flags.map(mapFeatureFlag);
    },

    async upsertFlag(input: {
      tenantId: string;
      key: string;
      enabled: boolean;
      type?: "boolean" | "kill_switch" | "ops_preview";
      description?: string | null;
      releaseChannel?: ReleaseChannel | null;
      configJson?: Record<string, unknown>;
    }): Promise<FeatureFlag> {
      const existing = await prisma.featureFlag.findFirst({
        where: {
          tenantId: input.tenantId,
          key: input.key,
          deletedAt: null
        }
      });

      if (existing) {
        const updated = await prisma.featureFlag.update({
          where: {
            id: existing.id
          },
          data: {
            enabled: input.enabled,
            description: input.description ?? existing.description,
            releaseChannel: input.releaseChannel ?? existing.releaseChannel,
            configJson: toJson(input.configJson ?? (existing.configJson as Record<string, unknown>))
          }
        });

        return mapFeatureFlag(updated);
      }

      const created = await prisma.featureFlag.create({
        data: {
          tenantId: input.tenantId,
          key: input.key,
          enabled: input.enabled,
          type: input.type ?? "boolean",
          description: input.description ?? null,
          releaseChannel: input.releaseChannel ?? null,
          configJson: toJson(input.configJson ?? {})
        }
      });

      return mapFeatureFlag(created);
    }
  };
}
