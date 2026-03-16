import type { Prisma, PrismaClient } from "@prisma/client";
import type { SystemSetting } from "@operator-inbox/shared";
import { mapSystemSetting } from "../mappers";

export function createSystemSettingRepository(prisma: PrismaClient) {
  const toJson = (value: Record<string, unknown> | Array<unknown>): Prisma.InputJsonValue =>
    value as Prisma.InputJsonValue;

  return {
    async findTenantSetting(tenantId: string, key: string): Promise<SystemSetting | null> {
      const setting = await prisma.systemSetting.findFirst({
        where: {
          tenantId,
          scope: "tenant",
          key,
          deletedAt: null
        }
      });

      return setting ? mapSystemSetting(setting) : null;
    },

    async upsertTenantSetting(
      tenantId: string,
      key: string,
      value: Record<string, unknown> | Array<unknown>,
      description: string
    ): Promise<SystemSetting> {
      const existing = await prisma.systemSetting.findFirst({
        where: {
          tenantId,
          scope: "tenant",
          key,
          deletedAt: null
        }
      });

      if (existing) {
        const updated = await prisma.systemSetting.update({
          where: {
            id: existing.id
          },
          data: {
            valueJson: toJson(value),
            description
          }
        });

        return mapSystemSetting(updated);
      }

      const created = await prisma.systemSetting.create({
        data: {
          tenantId,
          scope: "tenant",
          key,
          valueJson: toJson(value),
          description
        }
      });

      return mapSystemSetting(created);
    }
  };
}
