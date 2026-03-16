import type { PrismaClient } from "@prisma/client";
import {
  createDefaultKnowledgeBase,
  createDefaultTenantPreferences,
  knowledgeBaseStateSchema,
  tenantPreferencesSchema,
  type KnowledgeBaseState,
  type TenantPreferences
} from "@operator-inbox/shared";
import { createSystemSettingRepository } from "../repositories/system-setting-repository";

async function getTenantOrThrow(prisma: PrismaClient, tenantSlug: string) {
  const tenant = await prisma.tenant.findUnique({
    where: {
      slug: tenantSlug
    }
  });

  if (!tenant) {
    throw new Error(`Tenant ${tenantSlug} was not found.`);
  }

  return tenant;
}

export function createAdminPreferencesService(prisma: PrismaClient) {
  const systemSettings = createSystemSettingRepository(prisma);

  return {
    async getPreferences(tenantSlug: string): Promise<TenantPreferences> {
      const tenant = await getTenantOrThrow(prisma, tenantSlug);
      const existing = await systemSettings.findTenantSetting(tenant.id, "tenant_preferences");

      if (!existing) {
        const defaults = createDefaultTenantPreferences(tenant.name, tenant.defaultTimezone);
        await this.savePreferences(tenantSlug, defaults);
        return defaults;
      }

      return tenantPreferencesSchema.parse(existing.valueJson);
    },

    async savePreferences(tenantSlug: string, preferences: TenantPreferences): Promise<TenantPreferences> {
      const tenant = await getTenantOrThrow(prisma, tenantSlug);
      const parsed = tenantPreferencesSchema.parse(preferences);

      await systemSettings.upsertTenantSetting(
        tenant.id,
        "tenant_preferences",
        parsed,
        "Operator preferences that guide proposal generation, routing, and draft defaults."
      );

      if (tenant.currentConfigVersionId) {
        const config = await prisma.tenantConfigVersion.findUnique({
          where: {
            id: tenant.currentConfigVersionId
          }
        });

        if (config) {
          const existingConfig =
            config.configJson && typeof config.configJson === "object"
              ? (config.configJson as Record<string, unknown>)
              : {};

          await prisma.tenantConfigVersion.update({
            where: {
              id: config.id
            },
            data: {
              configJson: {
                ...existingConfig,
                preferences: parsed
              }
            }
          });
        }
      }

      return parsed;
    },

    async getKnowledgeBase(tenantSlug: string): Promise<KnowledgeBaseState> {
      const tenant = await getTenantOrThrow(prisma, tenantSlug);
      const existing = await systemSettings.findTenantSetting(tenant.id, "tenant_knowledge_base");

      if (!existing) {
        const defaults = createDefaultKnowledgeBase(tenant.name);
        await this.saveKnowledgeBase(tenantSlug, defaults);
        return defaults;
      }

      return knowledgeBaseStateSchema.parse(existing.valueJson);
    },

    async saveKnowledgeBase(tenantSlug: string, state: KnowledgeBaseState): Promise<KnowledgeBaseState> {
      const tenant = await getTenantOrThrow(prisma, tenantSlug);
      const parsed = knowledgeBaseStateSchema.parse(state);

      await systemSettings.upsertTenantSetting(
        tenant.id,
        "tenant_knowledge_base",
        parsed,
        "Structured tenant knowledge base entries used as proposal-generation context references."
      );

      return parsed;
    },

    async getAdminState(tenantSlug: string) {
      const [preferences, knowledgeBase] = await Promise.all([
        this.getPreferences(tenantSlug),
        this.getKnowledgeBase(tenantSlug)
      ]);

      return {
        preferences,
        knowledgeBase
      };
    }
  };
}
