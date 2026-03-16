import type { Mailbox, Source } from "@operator-inbox/shared";
import { mapMailbox, mapSource } from "../mappers";
import type { PrismaClient } from "@prisma/client";

type ResolvedMailbox = {
  mailbox: Mailbox;
  source: Source | null;
};

export function createMailboxRepository(prisma: PrismaClient) {
  return {
    async findByTenantAndAddress(tenantId: string, emailAddress: string): Promise<ResolvedMailbox | null> {
      const mailbox = await prisma.mailbox.findFirst({
        where: {
          tenantId,
          emailAddress: emailAddress.toLowerCase(),
          deletedAt: null
        },
        include: {
          source: true
        }
      });

      if (!mailbox) {
        return null;
      }

      return {
        mailbox: mapMailbox(mailbox),
        source: mailbox.source ? mapSource(mailbox.source) : null
      };
    }
  };
}
