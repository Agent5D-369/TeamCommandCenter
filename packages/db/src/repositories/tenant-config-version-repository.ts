import type { Prisma, PrismaClient } from "@prisma/client";
import type { ReleaseChannel, TenantConfigVersion } from "@operator-inbox/shared";
import { mapTenantConfigVersion } from "../mappers";

export function createTenantConfigVersionRepository(prisma: PrismaClient) {
  const toJson = (value: Record<string, unknown>): Prisma.InputJsonValue =>
    value as Prisma.InputJsonValue;

  return {
    async listForTenant(tenantId: string): Promise<TenantConfigVersion[]> {
      const versions = await prisma.tenantConfigVersion.findMany({
        where: {
          tenantId
        },
        orderBy: {
          version: "desc"
        }
      });

      return versions.map(mapTenantConfigVersion);
    },

    async createCandidateFromCurrent(input: {
      tenantId: string;
      createdByUserId?: string | null;
      schemaVersion: number;
      releaseChannel: ReleaseChannel;
      notes: string | null;
      configPatch?: Record<string, unknown>;
    }): Promise<TenantConfigVersion> {
      const current = await prisma.tenant.findUnique({
        where: {
          id: input.tenantId
        },
        include: {
          currentConfigVersion: true
        }
      });

      if (!current) {
        throw new Error(`Tenant ${input.tenantId} was not found.`);
      }

      const baseConfig =
        current.currentConfigVersion?.configJson && typeof current.currentConfigVersion.configJson === "object"
          ? (current.currentConfigVersion.configJson as Record<string, unknown>)
          : {};
      const nextVersion = (current.currentConfigVersion?.version ?? 0) + 1;
      const created = await prisma.tenantConfigVersion.create({
        data: {
          tenantId: input.tenantId,
          version: nextVersion,
          schemaVersion: input.schemaVersion,
          releaseChannel: input.releaseChannel,
          rolloutStatus: "candidate",
          createdByUserId: input.createdByUserId ?? null,
          notes: input.notes,
          configJson: toJson({
            ...baseConfig,
            ...(input.configPatch ?? {})
          })
        }
      });

      return mapTenantConfigVersion(created);
    },

    async activateVersion(tenantId: string, versionId: string): Promise<TenantConfigVersion> {
      const version = await prisma.tenantConfigVersion.findUnique({
        where: {
          id: versionId
        }
      });

      if (!version || version.tenantId !== tenantId) {
        throw new Error(`Tenant config version ${versionId} was not found.`);
      }

      await prisma.$transaction([
        prisma.tenantConfigVersion.updateMany({
          where: {
            tenantId,
            rolloutStatus: "active",
            id: {
              not: versionId
            }
          },
          data: {
            rolloutStatus: "rolled_back"
          }
        }),
        prisma.tenantConfigVersion.update({
          where: {
            id: versionId
          },
          data: {
            rolloutStatus: "active",
            activatedAt: new Date()
          }
        }),
        prisma.tenant.update({
          where: {
            id: tenantId
          },
          data: {
            currentConfigVersionId: versionId
          }
        })
      ]);

      const activated = await prisma.tenantConfigVersion.findUniqueOrThrow({
        where: {
          id: versionId
        }
      });

      return mapTenantConfigVersion(activated);
    }
  };
}
