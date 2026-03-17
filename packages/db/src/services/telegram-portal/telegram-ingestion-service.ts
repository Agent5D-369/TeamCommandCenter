import type { Prisma, PrismaClient } from "@prisma/client";
import type { Artifact, Interaction, ProcessingRun } from "@operator-inbox/shared";
import {
  computeTelegramIdempotencyKey,
  computeTelegramInboundEventKey,
  computeTelegramProcessingIdempotencyKey,
  computeTelegramThreadKey,
  createTelegramBotResponse,
  detectTelegramIntent,
  isTelegramMessageAmbiguous,
  linkedTelegramUserSchema,
  shouldActivateMentionOnlyMode,
  telegramSourceMappingConfigSchema,
  type LinkedTelegramUser,
  type NormalizedTelegramInput,
  type TelegramBotResponse
} from "@operator-inbox/shared";
import { createArtifactRepository } from "../../repositories/artifact-repository";
import { createInteractionRepository } from "../../repositories/interaction-repository";
import { createProcessingRunRepository } from "../../repositories/processing-run-repository";
import { createProfileRepository } from "../../repositories/profile-repository";
import { createSourceRepository } from "../../repositories/source-repository";
import { createSystemSettingRepository } from "../../repositories/system-setting-repository";
import { mapArtifact, mapInteraction } from "../../mappers";
import { createRolloutControlsService } from "../rollout-controls-service";
import { createTelegramChannelAdapter } from "./telegram-channel-adapter";

const linkedUsersSettingKey = "telegram_linked_users";

export type TelegramIngestionResult = {
  eventKey: string;
  interactionId: string | null;
  interaction: Interaction | null;
  processingRun: ProcessingRun;
  artifacts: Artifact[];
  sourceId: string | null;
  queueId: string | null;
  botResponse: TelegramBotResponse | null;
  duplicate: boolean;
};

type TelegramInteractionDetail = {
  interaction: Interaction;
  artifacts: Artifact[];
  sourceDisplayName: string | null;
  queueName: string | null;
  profileName: string | null;
};

function toJson(value: Record<string, unknown>): Prisma.InputJsonValue {
  return value as Prisma.InputJsonValue;
}

function parseLinkedUsers(value: unknown): LinkedTelegramUser[] {
  if (!Array.isArray(value)) {
    return [];
  }

  return value.map((entry) => linkedTelegramUserSchema.parse(entry));
}

function parseSourceConfig(value: unknown) {
  return telegramSourceMappingConfigSchema.parse({
    chatId: "",
    threadId: null,
    botUsername: "@quicklaunch_ops_bot",
    capturePlainLanguage: true,
    ...(value && typeof value === "object" ? value : {})
  });
}

function findLinkedUser(linkedUsers: LinkedTelegramUser[], input: NormalizedTelegramInput) {
  return (
    linkedUsers.find((user) => user.telegramUserId === input.sender.telegramUserId) ??
    linkedUsers.find((user) =>
      user.username && input.sender.username
        ? user.username.toLowerCase() === input.sender.username.toLowerCase()
        : false
    ) ??
    null
  );
}

async function persistTelegramArtifacts(
  prisma: PrismaClient,
  interactionId: string,
  tenantId: string,
  sourceId: string,
  input: NormalizedTelegramInput
) {
  const artifactRepository = createArtifactRepository(prisma);
  const artifacts: Artifact[] = [];

  artifacts.push(
    await artifactRepository.create({
      tenantId,
      interactionId,
      sourceId,
      kind: "telegram_message",
      contentType: "application/json",
      fileName: `telegram-${input.message.messageId}.json`,
      sourceExcerpt: input.message.text?.slice(0, 500) ?? null,
      metadataJson: {
        chatId: input.chat.id,
        threadId: input.message.threadId ?? null,
        messageId: input.message.messageId,
        sender: input.sender
      }
    })
  );

  for (const [index, attachment] of input.message.attachments.entries()) {
    artifacts.push(
      await artifactRepository.create({
        tenantId,
        interactionId,
        sourceId,
        kind: "telegram_attachment",
        contentType: attachment.contentType ?? "application/octet-stream",
        fileName: attachment.fileName ?? `telegram-attachment-${index + 1}`,
        sizeBytes: attachment.sizeBytes ?? null,
        sourceExcerpt: input.message.text?.slice(0, 240) ?? null,
        metadataJson: {
          fileId: attachment.fileId ?? null,
          chatId: input.chat.id,
          messageId: input.message.messageId
        }
      })
    );
  }

  return artifacts;
}

export function createTelegramIngestionService(prisma: PrismaClient) {
  const sourceRepository = createSourceRepository(prisma);
  const systemSettingRepository = createSystemSettingRepository(prisma);
  const processingRunRepository = createProcessingRunRepository(prisma);
  const interactionRepository = createInteractionRepository(prisma);
  const profileRepository = createProfileRepository(prisma);
  const adapter = createTelegramChannelAdapter();
  const rolloutControls = createRolloutControlsService(prisma);

  async function ingestOne(input: NormalizedTelegramInput): Promise<TelegramIngestionResult> {
    const tenant = await prisma.tenant.findUnique({
      where: {
        slug: input.tenantSlug
      }
    });

    if (!tenant) {
      throw new Error(`Tenant ${input.tenantSlug} was not found.`);
    }

    const [sources, linkedUsersSetting] = await Promise.all([
      sourceRepository.listTelegramSourcesForTenant(tenant.id),
      systemSettingRepository.findTenantSetting(tenant.id, linkedUsersSettingKey)
    ]);

    const matchedSource =
      sources.find((source) => {
        const config = parseSourceConfig(source.configJson);

        if (source.mode !== input.sourceMode) {
          return false;
        }

        if (input.sourceMode === "telegram_dm") {
          return input.chat.type === "private" && (!config.chatId || config.chatId === input.chat.id);
        }

        if (!config.chatId || config.chatId !== input.chat.id) {
          return false;
        }

        return (config.threadId ?? null) === (input.message.threadId ?? null);
      }) ?? null;

    if (!matchedSource) {
      throw new Error(`No Telegram source mapping matched chat ${input.chat.id} for ${tenant.slug}.`);
    }

    const linkedUsers = parseLinkedUsers(linkedUsersSetting?.valueJson);
    const linkedUser = findLinkedUser(linkedUsers, input);
    const isLinked = linkedUser?.status === "linked";
    const officialProposalEligible = Boolean(
      isLinked &&
        linkedUser?.linkedUserId &&
        (matchedSource.allowedUserIdsJson.length === 0 ||
          matchedSource.allowedUserIdsJson.includes(linkedUser.linkedUserId))
    );
    const intent = detectTelegramIntent(input);
    const mentionActivated = shouldActivateMentionOnlyMode(input);
    const isAmbiguous = isTelegramMessageAmbiguous(input);
    const inboundEventKey = computeTelegramInboundEventKey(input);
    const interactionIdempotencyKey = computeTelegramIdempotencyKey(input);
    const processingIdempotencyKey = computeTelegramProcessingIdempotencyKey(input);

    let shouldCapture = true;
    let botResponse: TelegramBotResponse | null = null;

    if (matchedSource.mode === "telegram_dm" && !isLinked) {
      shouldCapture = false;
      botResponse = createTelegramBotResponse("not_allowed", false, false);
    } else if (matchedSource.mode === "telegram_mention_only" && !mentionActivated) {
      shouldCapture = false;
      botResponse = null;
    } else if (matchedSource.mode === "telegram_mention_only" && !isLinked) {
      shouldCapture = false;
      botResponse = createTelegramBotResponse("not_allowed", false, false);
    } else if (isAmbiguous) {
      botResponse = createTelegramBotResponse("needs_clarification", officialProposalEligible, true);
    } else {
      botResponse = createTelegramBotResponse("captured", officialProposalEligible, true);
    }

    const run =
      (await processingRunRepository.findByIdempotencyKey(tenant.id, processingIdempotencyKey)) ??
      (await processingRunRepository.startRun({
        tenantId: tenant.id,
        idempotencyKey: processingIdempotencyKey,
        runType: "ingest",
        sourceId: matchedSource.id,
        inputJson: {
          providerKey: "telegram",
          chatId: input.chat.id,
          messageId: input.message.messageId,
          mode: matchedSource.mode
        }
      }));

    const existingByEvent = await interactionRepository.findByInboundEventKey(tenant.id, inboundEventKey);
    const existingByIdempotency = await interactionRepository.findByIdempotencyKey(
      tenant.id,
      interactionIdempotencyKey
    );
    const existingInteraction = existingByEvent ?? existingByIdempotency;

    if (existingInteraction) {
      const finished = await processingRunRepository.markRunFinished(
        run.id,
        "idempotent_skip",
        {
          reason: "duplicate_telegram_event",
          interactionId: existingInteraction.id
        },
        undefined,
        undefined,
        existingInteraction.id
      );

      return {
        eventKey: inboundEventKey,
        interactionId: existingInteraction.id,
        interaction: existingInteraction,
        processingRun: finished,
        artifacts: [],
        sourceId: matchedSource.id,
        queueId: matchedSource.queueId ?? null,
        botResponse,
        duplicate: true
      };
    }

    await processingRunRepository.markRunStarted(run.id);

    if (!shouldCapture) {
      const finished = await processingRunRepository.markRunFinished(run.id, "succeeded", {
        skipped: true,
        responseStyle: botResponse?.style ?? "silent_skip"
      });

      await rolloutControls.recordUsage(tenant.id, [
        {
          metricKey: "telegram_messages_processed",
          amount: 1
        }
      ]);

      return {
        eventKey: inboundEventKey,
        interactionId: null,
        interaction: null,
        processingRun: finished,
        artifacts: [],
        sourceId: matchedSource.id,
        queueId: matchedSource.queueId ?? null,
        botResponse,
        duplicate: false
      };
    }

    const profile = await profileRepository.ensureTelegramProfile(
      tenant.id,
      input.sender.telegramUserId,
      input.sender.username ?? null,
      input.sender.displayName
    );
    const threadKey = computeTelegramThreadKey(input);
    const interaction = await interactionRepository.createNormalizedInteraction({
      tenantId: tenant.id,
      sourceId: matchedSource.id,
      mailboxId: null,
      queueId: matchedSource.queueId ?? null,
      projectId: null,
      profileId: profile.id,
      inboundEventKey,
      idempotencyKey: interactionIdempotencyKey,
      externalThreadId: threadKey,
      externalMessageId: input.message.messageId,
      sourceThreadKey: threadKey,
      subject: input.chat.title ?? input.sender.displayName,
      normalizedText: input.message.text ?? null,
      summary: null,
      sourceReceivedAt: new Date(input.message.sentAt),
      occurredAt: new Date(input.message.sentAt),
      sourceIdentifiersJson: {
        chatId: input.chat.id,
        messageId: input.message.messageId,
        threadId: input.message.threadId ?? null
      },
      metadataJson: {
        channel: "telegram",
        mode: matchedSource.mode,
        chat: input.chat,
        sender: input.sender,
        intent,
        botResponseStyle: botResponse?.style ?? null,
        officialProposalEligible,
        linkedUserId: linkedUser?.linkedUserId ?? null,
        activation: {
          mentionsBot: input.message.mentionsBot,
          isReplyToBot: input.message.isReplyToBot,
          command: input.message.command ?? null
        }
      }
    });
    const artifacts = await persistTelegramArtifacts(
      prisma,
      interaction.id,
      tenant.id,
      matchedSource.id,
      input
    );

    await prisma.eventLog.create({
      data: {
        tenantId: tenant.id,
        entityType: "interaction",
        entityId: interaction.id,
        eventType: "interaction.telegram_captured",
        actorType: "provider",
        payloadJson: toJson({
          sourceId: matchedSource.id,
          mode: matchedSource.mode,
          chatId: input.chat.id,
          officialProposalEligible
        })
      }
    });

    const finished = await processingRunRepository.markRunFinished(
      run.id,
      "succeeded",
      {
        interactionId: interaction.id,
        artifactCount: artifacts.length,
        botResponseStyle: botResponse?.style ?? null
      },
      undefined,
      undefined,
      interaction.id
    );

    await rolloutControls.recordUsage(tenant.id, [
      {
        metricKey: "interactions_ingested",
        amount: 1
      },
      {
        metricKey: "interactions_processed",
        amount: 1
      },
      {
        metricKey: "telegram_messages_processed",
        amount: 1
      },
      {
        metricKey: "artifacts_stored",
        amount: artifacts.length
      }
    ]);

    return {
      eventKey: inboundEventKey,
      interactionId: interaction.id,
      interaction,
      processingRun: finished,
      artifacts,
      sourceId: matchedSource.id,
      queueId: matchedSource.queueId ?? null,
      botResponse,
      duplicate: false
    };
  }

  return {
    async ingestFixture(payload: unknown) {
      const inputs = await adapter.normalize(payload);
      const results: TelegramIngestionResult[] = [];

      for (const input of inputs) {
        results.push(await ingestOne(input));
      }

      return results;
    },

    async getInteractionDetail(interactionId: string): Promise<TelegramInteractionDetail | null> {
      const interaction = await prisma.interaction.findUnique({
        where: {
          id: interactionId
        },
        include: {
          source: true,
          queue: true,
          profile: true,
          artifacts: {
            where: {
              deletedAt: null
            }
          }
        }
      });

      if (!interaction) {
        return null;
      }

      const metadata =
        interaction.metadataJson && typeof interaction.metadataJson === "object"
          ? (interaction.metadataJson as Record<string, unknown>)
          : {};

      if (metadata.channel !== "telegram") {
        return null;
      }

      return {
        interaction: mapInteraction(interaction),
        artifacts: interaction.artifacts.map(mapArtifact),
        sourceDisplayName: interaction.source?.displayName ?? null,
        queueName: interaction.queue?.name ?? null,
        profileName: interaction.profile?.displayName ?? null
      };
    }
  };
}
