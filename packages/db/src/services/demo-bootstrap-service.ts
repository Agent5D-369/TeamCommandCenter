import type { PrismaClient } from "@prisma/client";
import type {
  TelegramFixtureHarness,
  VaultInboxFixtureEvent
} from "@operator-inbox/shared";
import { createEmailIngestionService } from "./mail-intake/email-ingestion-service";
import { createProposalEngineService } from "./proposal-engine/proposal-engine-service";
import { createTelegramIngestionService } from "./telegram-portal/telegram-ingestion-service";

type DemoBootstrapProposalSummary = {
  proposalId: string;
  interactionId: string;
  summary: string;
  state: string;
  itemCount: number;
  receiptCount: number;
  reusedExistingProposal: boolean;
};

export type DemoBootstrapResult = {
  tenantSlug: string;
  email: {
    interactionId: string;
    duplicate: boolean;
    subject: string | null;
    threadKey: string;
  };
  telegram: {
    interactionId: string;
    duplicate: boolean;
    subject: string | null;
    threadKey: string | null;
  };
  proposals: DemoBootstrapProposalSummary[];
};

async function getLatestProposalSummary(prisma: PrismaClient, interactionId: string) {
  const proposal = await prisma.proposal.findFirst({
    where: {
      interactionId,
      deletedAt: null
    },
    include: {
      items: {
        where: {
          deletedAt: null
        },
        include: {
          receipts: true
        }
      }
    },
    orderBy: {
      createdAt: "desc"
    }
  });

  if (!proposal) {
    return null;
  }

  const itemCount = proposal.items.length;
  const receiptCount = proposal.items.reduce(
    (count: number, item: (typeof proposal.items)[number]) => count + item.receipts.length,
    0
  );

  return {
    proposalId: proposal.id,
    interactionId: proposal.interactionId,
    summary: proposal.summary,
    state: proposal.state,
    itemCount,
    receiptCount,
    reusedExistingProposal: true
  } satisfies DemoBootstrapProposalSummary;
}

export function createDemoBootstrapService(prisma: PrismaClient) {
  const emailIngestion = createEmailIngestionService(prisma);
  const telegramIngestion = createTelegramIngestionService(prisma);
  const proposalEngine = createProposalEngineService(prisma);

  return {
    async bootstrapFixtureFlow(input: {
      tenantSlug: string;
      emailEvent: VaultInboxFixtureEvent;
      telegramPayload: TelegramFixtureHarness;
    }): Promise<DemoBootstrapResult> {
      const emailResults = await emailIngestion.ingestVaultInboxFixture(input.emailEvent);
      const emailResult = emailResults[0];

      if (!emailResult) {
        throw new Error("Email fixture ingestion did not produce a result.");
      }

      const telegramResults = await telegramIngestion.ingestFixture(input.telegramPayload);
      const telegramResult = telegramResults.find((result) => result.interactionId);

      if (!telegramResult?.interactionId || !telegramResult.interaction) {
        throw new Error("Telegram fixture ingestion did not produce a captured interaction.");
      }

      const proposals: DemoBootstrapProposalSummary[] = [];

      for (const interactionId of [emailResult.interactionId, telegramResult.interactionId]) {
        const existingProposal = await getLatestProposalSummary(prisma, interactionId);

        if (existingProposal) {
          proposals.push(existingProposal);
          continue;
        }

        await proposalEngine.generateForInteraction(interactionId);
        const createdProposal = await getLatestProposalSummary(prisma, interactionId);

        if (!createdProposal) {
          throw new Error(`Proposal generation completed without a persisted proposal for ${interactionId}.`);
        }

        proposals.push({
          ...createdProposal,
          reusedExistingProposal: false
        });
      }

      return {
        tenantSlug: input.tenantSlug,
        email: {
          interactionId: emailResult.interactionId,
          duplicate: emailResult.duplicate,
          subject: emailResult.interaction.subject ?? null,
          threadKey: emailResult.threadKey
        },
        telegram: {
          interactionId: telegramResult.interactionId,
          duplicate: telegramResult.duplicate,
          subject: telegramResult.interaction.subject ?? null,
          threadKey: telegramResult.interaction.sourceThreadKey ?? null
        },
        proposals
      };
    }
  };
}
