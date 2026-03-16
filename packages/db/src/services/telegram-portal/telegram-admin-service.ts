import type { PrismaClient } from "@prisma/client";
import {
  linkedTelegramUserSchema,
  telegramAdminStateSchema,
  telegramSourceMappingConfigSchema,
  type TelegramAdminState
} from "@operator-inbox/shared";
import { createSourceRepository } from "../../repositories/source-repository";
import { createSystemSettingRepository } from "../../repositories/system-setting-repository";

const linkedUsersSettingKey = "telegram_linked_users";

function parseSourceConfig(value: unknown) {
  const parsed = telegramSourceMappingConfigSchema.safeParse(value);

  if (parsed.success) {
    return parsed.data;
  }

  return telegramSourceMappingConfigSchema.parse({
    chatId: "",
    threadId: null,
    botUsername: "@quicklaunch_ops_bot",
    capturePlainLanguage: true
  });
}

export function createTelegramAdminService(prisma: PrismaClient) {
  const sourceRepository = createSourceRepository(prisma);
  const settingRepository = createSystemSettingRepository(prisma);
  const getAdminState = async (tenantSlug: string): Promise<TelegramAdminState> => {
    const tenant = await prisma.tenant.findUnique({
      where: {
        slug: tenantSlug
      }
    });

    if (!tenant) {
      throw new Error(`Tenant ${tenantSlug} was not found.`);
    }

    const [sources, linkedUserSetting] = await Promise.all([
      sourceRepository.listTelegramSourcesForTenant(tenant.id),
      settingRepository.findTenantSetting(tenant.id, linkedUsersSettingKey)
    ]);

    const queues = await prisma.queue.findMany({
      where: {
        tenantId: tenant.id,
        deletedAt: null
      }
    });
    const queueMap = new Map(queues.map((queue) => [queue.id, queue.name]));
    const linkedUsersRaw = Array.isArray(linkedUserSetting?.valueJson) ? linkedUserSetting.valueJson : [];

    return telegramAdminStateSchema.parse({
      tenantSlug,
      sources: sources.map((source) => {
        const config = parseSourceConfig(source.configJson);

        return {
          sourceId: source.id,
          displayName: source.displayName,
          mode: source.mode,
          status: source.status,
          queueId: source.queueId ?? null,
          queueName: source.queueId ? queueMap.get(source.queueId) ?? null : null,
          chatId: config.chatId || null,
          threadId: config.threadId ?? null,
          botUsername: config.botUsername,
          allowedUserIds: source.allowedUserIdsJson,
          capturePlainLanguage: config.capturePlainLanguage
        };
      }),
      linkedUsers: linkedUsersRaw.map((entry) => linkedTelegramUserSchema.parse(entry))
    });
  };

  return {
    getAdminState,

    async saveAdminState(state: TelegramAdminState): Promise<TelegramAdminState> {
      const parsed = telegramAdminStateSchema.parse(state);
      const tenant = await prisma.tenant.findUnique({
        where: {
          slug: parsed.tenantSlug
        }
      });

      if (!tenant) {
        throw new Error(`Tenant ${parsed.tenantSlug} was not found.`);
      }

      for (const source of parsed.sources) {
        await sourceRepository.updateTelegramSource(source.sourceId, {
          queueId: source.queueId ?? null,
          mode: source.mode,
          status: source.status,
          displayName: source.displayName,
          allowedUserIdsJson: source.allowedUserIds,
          configJson: telegramSourceMappingConfigSchema.parse({
            chatId: source.chatId ?? "",
            threadId: source.threadId ?? null,
            botUsername: source.botUsername,
            capturePlainLanguage: source.capturePlainLanguage
          })
        });
      }

      await settingRepository.upsertTenantSetting(
        tenant.id,
        linkedUsersSettingKey,
        parsed.linkedUsers,
        "Linked Telegram user placeholders"
      );

      return getAdminState(parsed.tenantSlug);
    }
  };
}
