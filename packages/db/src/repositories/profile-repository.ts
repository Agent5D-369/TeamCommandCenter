import type { Prisma, PrismaClient } from "@prisma/client";
import type { Profile } from "@operator-inbox/shared";
import { mapProfile } from "../mappers";

export function createProfileRepository(prisma: PrismaClient) {
  const toJson = (value: Record<string, unknown>): Prisma.InputJsonValue =>
    value as Prisma.InputJsonValue;

  return {
    async ensureEmailProfile(
      tenantId: string,
      email: string,
      displayName: string | null | undefined
    ): Promise<Profile> {
      const normalizedEmail = email.trim().toLowerCase();
      const existing = await prisma.profile.findFirst({
        where: {
          tenantId,
          email: normalizedEmail,
          deletedAt: null
        }
      });

      if (existing) {
        if (displayName && displayName !== existing.displayName) {
          const updated = await prisma.profile.update({
            where: {
              id: existing.id
            },
            data: {
              displayName
            }
          });

          return mapProfile(updated);
        }

        return mapProfile(existing);
      }

      const created = await prisma.profile.create({
        data: {
          tenantId,
          email: normalizedEmail,
          displayName: displayName?.trim() || normalizedEmail,
          metadataJson: toJson({
            source: "email_intake"
          })
        }
      });

      return mapProfile(created);
    },

    async ensureTelegramProfile(
      tenantId: string,
      telegramUserId: string,
      username: string | null | undefined,
      displayName: string
    ): Promise<Profile> {
      const existing = await prisma.profile.findFirst({
        where: {
          tenantId,
          metadataJson: {
            path: ["telegramUserId"],
            equals: telegramUserId
          },
          deletedAt: null
        }
      });

      if (existing) {
        const updated = await prisma.profile.update({
          where: {
            id: existing.id
          },
          data: {
            displayName,
            telegramHandle: username ?? existing.telegramHandle,
            metadataJson: toJson({
              ...(existing.metadataJson as Record<string, unknown>),
              telegramUserId,
              source: "telegram_portal"
            })
          }
        });

        return mapProfile(updated);
      }

      const created = await prisma.profile.create({
        data: {
          tenantId,
          displayName,
          telegramHandle: username ?? null,
          metadataJson: toJson({
            telegramUserId,
            source: "telegram_portal"
          })
        }
      });

      return mapProfile(created);
    }
  };
}
