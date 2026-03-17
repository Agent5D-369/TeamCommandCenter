import type { PrismaClient } from "@prisma/client";
import type { Artifact, Interaction, ProcessingRun } from "@operator-inbox/shared";
import {
  computeEmailIdempotencyKey,
  computeEmailThreadKey,
  computeInboundEventKey,
  computeMailProcessingIdempotencyKey,
  createAttachmentStorageKey,
  createRawEmailStorageKey,
  type GmailReadonlyFixturePayload,
  type NormalizedInboundEmail,
  type VaultInboxFixtureEvent
} from "@operator-inbox/shared";
import { createArtifactRepository } from "../../repositories/artifact-repository";
import { createInteractionRepository } from "../../repositories/interaction-repository";
import { createMailboxRepository } from "../../repositories/mailbox-repository";
import { createProcessingRunRepository } from "../../repositories/processing-run-repository";
import { createProfileRepository } from "../../repositories/profile-repository";
import { mapArtifact, mapInteraction } from "../../mappers";
import { createGmailReadonlyMailProvider } from "./gmail-readonly-provider";
import type { MailProvider } from "./mail-provider";
import { createRolloutControlsService } from "../rollout-controls-service";
import { createVaultInboxMailProvider } from "./vault-inbox-provider";

export type IngestedEmailResult = {
  eventKey: string;
  interactionId: string;
  interaction: Interaction;
  processingRun: ProcessingRun;
  artifacts: Artifact[];
  mailboxAddress: string;
  threadKey: string;
  duplicate: boolean;
};

type InteractionDetail = {
  interaction: Interaction;
  artifacts: Artifact[];
  mailboxName: string | null;
  mailboxAddress: string | null;
  queueName: string | null;
  sourceDisplayName: string | null;
  profileName: string | null;
};

function pickSourceId(
  normalizedEmail: NormalizedInboundEmail,
  resolvedSourceId: string | null,
  fallbackSourceId: string | null
) {
  return resolvedSourceId ?? fallbackSourceId ?? `${normalizedEmail.tenantSlug}-${normalizedEmail.providerKey}`;
}

function buildInteractionMetadata(
  normalizedEmail: NormalizedInboundEmail,
  threadKey: string,
  mailboxAddress: string,
  queueKey: string | null
) {
  return {
    channel: "email",
    providerKey: normalizedEmail.providerKey,
    threading: {
      strategy: "references_in_reply_to_subject_participants",
      threadKey,
      references: normalizedEmail.references,
      inReplyTo: normalizedEmail.inReplyTo ?? null
    },
    envelope: {
      headers: normalizedEmail.headers,
      from: normalizedEmail.from,
      to: normalizedEmail.to,
      cc: normalizedEmail.cc,
      bcc: normalizedEmail.bcc,
      bodyHtml: normalizedEmail.bodyHtml ?? null,
      sentAt: normalizedEmail.sentAt ?? null,
      receivedAt: normalizedEmail.receivedAt,
      mailboxAddress,
      queueId: queueKey
    },
    attachments: normalizedEmail.attachments.map((attachment) => ({
      fileName: attachment.fileName ?? null,
      contentType: attachment.contentType ?? null,
      sizeBytes: attachment.sizeBytes ?? null,
      contentId: attachment.contentId ?? null,
      isInline: attachment.isInline
    })),
    rawEmailAvailable: Boolean(normalizedEmail.rawEmail),
    metadata: normalizedEmail.metadata
  };
}

async function persistArtifacts(
  prisma: PrismaClient,
  interactionId: string,
  tenantId: string,
  sourceId: string,
  mailboxId: string,
  normalizedEmail: NormalizedInboundEmail
) {
  const artifactRepository = createArtifactRepository(prisma);
  const artifacts: Artifact[] = [];

  if (normalizedEmail.rawEmail || normalizedEmail.bodyText || normalizedEmail.bodyHtml) {
    artifacts.push(
      await artifactRepository.create({
        tenantId,
        interactionId,
        sourceId,
        mailboxId,
        kind: "raw_email",
        contentType: "message/rfc822",
        fileName: `${normalizedEmail.subject ?? "message"}.eml`,
        storageKey: createRawEmailStorageKey(normalizedEmail),
        sourceExcerpt: normalizedEmail.bodyText?.slice(0, 500) ?? null,
        metadataJson: {
          rawEmail: normalizedEmail.rawEmail ?? null,
          bodyText: normalizedEmail.bodyText ?? null,
          bodyHtml: normalizedEmail.bodyHtml ?? null,
          headers: normalizedEmail.headers
        }
      })
    );
  }

  for (const [index, attachment] of normalizedEmail.attachments.entries()) {
    artifacts.push(
      await artifactRepository.create({
        tenantId,
        interactionId,
        sourceId,
        mailboxId,
        kind: "email_attachment",
        contentType: attachment.contentType ?? "application/octet-stream",
        fileName: attachment.fileName ?? `attachment-${index + 1}`,
        sizeBytes: attachment.sizeBytes ?? null,
        sha256: attachment.sha256 ?? null,
        storageKey: createAttachmentStorageKey(normalizedEmail, attachment, index),
        sourceExcerpt: normalizedEmail.subject ?? null,
        metadataJson: {
          contentDisposition: attachment.contentDisposition ?? null,
          contentId: attachment.contentId ?? null,
          isInline: attachment.isInline,
          contentBase64Present: Boolean(attachment.contentBase64)
        }
      })
    );
  }

  return artifacts;
}

async function ingestNormalizedEmail(
  prisma: PrismaClient,
  normalizedEmail: NormalizedInboundEmail
): Promise<IngestedEmailResult> {
  const tenant = await prisma.tenant.findUnique({
    where: {
      slug: normalizedEmail.tenantSlug
    }
  });

  if (!tenant) {
    throw new Error(`Tenant ${normalizedEmail.tenantSlug} was not found.`);
  }

  const mailboxRepository = createMailboxRepository(prisma);
  const interactionRepository = createInteractionRepository(prisma);
  const processingRunRepository = createProcessingRunRepository(prisma);
  const profileRepository = createProfileRepository(prisma);
  const rolloutControls = createRolloutControlsService(prisma);

  const resolvedMailbox = await mailboxRepository.findByTenantAndAddress(
    tenant.id,
    normalizedEmail.routedMailboxAddress
  );

  if (!resolvedMailbox) {
    throw new Error(`Mailbox ${normalizedEmail.routedMailboxAddress} was not found for ${tenant.slug}.`);
  }

  const mailbox = resolvedMailbox.mailbox;
  const sourceId = pickSourceId(
    normalizedEmail,
    resolvedMailbox.source?.id ?? null,
    mailbox.sourceId ?? null
  );
  const threadKey = computeEmailThreadKey(normalizedEmail);
  const inboundEventKey = computeInboundEventKey(normalizedEmail);
  const interactionIdempotencyKey = computeEmailIdempotencyKey(normalizedEmail);
  const processingIdempotencyKey = computeMailProcessingIdempotencyKey(normalizedEmail);

  const existingByEvent = await interactionRepository.findByInboundEventKey(tenant.id, inboundEventKey);
  const existingByIdempotency = await interactionRepository.findByIdempotencyKey(
    tenant.id,
    interactionIdempotencyKey
  );
  const existingInteraction = existingByEvent ?? existingByIdempotency;

  const run =
    (await processingRunRepository.findByIdempotencyKey(tenant.id, processingIdempotencyKey)) ??
    (await processingRunRepository.startRun({
      tenantId: tenant.id,
      idempotencyKey: processingIdempotencyKey,
      runType: "ingest",
      sourceId,
      mailboxId: mailbox.id,
      inputJson: {
        providerKey: normalizedEmail.providerKey,
        eventId: normalizedEmail.eventId,
        routedMailboxAddress: normalizedEmail.routedMailboxAddress,
        messageId: normalizedEmail.messageId ?? null
      }
    }));

  if (existingInteraction) {
    const finishedRun =
      run.status === "succeeded" || run.status === "idempotent_skip"
        ? run
        : await processingRunRepository.markRunFinished(
            run.id,
            "idempotent_skip",
            {
              reason: "duplicate_inbound_event",
              interactionId: existingInteraction.id,
              inboundEventKey
            },
            undefined,
            undefined,
            existingInteraction.id
          );

    return {
      eventKey: inboundEventKey,
      interactionId: existingInteraction.id,
      interaction: existingInteraction,
      processingRun: finishedRun,
      artifacts: [],
      mailboxAddress: mailbox.emailAddress,
      threadKey,
      duplicate: true
    };
  }

  await processingRunRepository.markRunStarted(run.id);

  const senderProfile = await profileRepository.ensureEmailProfile(
    tenant.id,
    normalizedEmail.from.email,
    normalizedEmail.from.name
  );

  const interaction = await interactionRepository.createNormalizedInteraction({
    tenantId: tenant.id,
    sourceId,
    mailboxId: mailbox.id,
      queueId: mailbox.queueId ?? null,
    projectId: null,
    profileId: senderProfile.id,
    inboundEventKey,
    idempotencyKey: interactionIdempotencyKey,
    externalThreadId:
      String(normalizedEmail.sourceIdentifiers.gmailThreadId ?? normalizedEmail.sourceIdentifiers.threadId ?? threadKey),
    externalMessageId: normalizedEmail.messageId ?? String(normalizedEmail.sourceIdentifiers.gmailMessageId ?? inboundEventKey),
    sourceThreadKey: threadKey,
    subject: normalizedEmail.subject ?? null,
    normalizedText: normalizedEmail.bodyText ?? null,
    summary: null,
    sourceReceivedAt: new Date(normalizedEmail.receivedAt),
    occurredAt: normalizedEmail.sentAt ? new Date(normalizedEmail.sentAt) : new Date(normalizedEmail.receivedAt),
    sourceIdentifiersJson: {
      ...normalizedEmail.sourceIdentifiers,
      messageId: normalizedEmail.messageId ?? null,
      inboundEventKey
    },
    metadataJson: buildInteractionMetadata(
      normalizedEmail,
      threadKey,
      mailbox.emailAddress,
      mailbox.queueId ?? null
    )
  });

  const artifacts = await persistArtifacts(
    prisma,
    interaction.id,
    tenant.id,
    sourceId,
    mailbox.id,
    normalizedEmail
  );

  await prisma.eventLog.create({
    data: {
      tenantId: tenant.id,
      entityType: "interaction",
      entityId: interaction.id,
      eventType: "interaction.email_captured",
      actorType: "provider",
      payloadJson: {
        providerKey: normalizedEmail.providerKey,
        mailboxAddress: mailbox.emailAddress,
        messageId: normalizedEmail.messageId ?? null,
        artifactCount: artifacts.length
      }
    }
  });

  const finishedRun = await processingRunRepository.markRunFinished(
    run.id,
    "succeeded",
    {
      interactionId: interaction.id,
      artifactCount: artifacts.length,
      threadKey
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
      metricKey: "emails_ingested",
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
    processingRun: finishedRun,
    artifacts,
    mailboxAddress: mailbox.emailAddress,
    threadKey,
    duplicate: false
  };
}

export function createEmailIngestionService(prisma: PrismaClient) {
  const ingest = async <TPayload>(provider: MailProvider<TPayload>, payload: TPayload) => {
    const normalizedEmails = await provider.normalize(payload);
    const results: IngestedEmailResult[] = [];

    for (const normalizedEmail of normalizedEmails) {
      results.push(await ingestNormalizedEmail(prisma, normalizedEmail));
    }

    return results;
  };

  return {
    async ingestVaultInboxFixture(payload: VaultInboxFixtureEvent) {
      return ingest(createVaultInboxMailProvider(), payload);
    },

    async ingestGmailReadonlyFixture(payload: GmailReadonlyFixturePayload) {
      return ingest(createGmailReadonlyMailProvider(), payload);
    },

    async listInteractionsForTenant(tenantSlug: string) {
      const tenant = await prisma.tenant.findUnique({
        where: {
          slug: tenantSlug
        }
      });

      if (!tenant) {
        throw new Error(`Tenant ${tenantSlug} was not found.`);
      }

      return prisma.interaction.findMany({
        where: {
          tenantId: tenant.id,
          deletedAt: null
        },
        include: {
          mailbox: true,
          queue: true,
          profile: true,
          source: true,
          artifacts: {
            where: {
              deletedAt: null
            }
          }
        },
        orderBy: {
          sourceReceivedAt: "desc"
        }
      });
    },

    async getInteractionDetail(interactionId: string): Promise<InteractionDetail | null> {
      const interaction = await prisma.interaction.findUnique({
        where: {
          id: interactionId
        },
        include: {
          mailbox: true,
          queue: true,
          source: true,
          profile: true,
          artifacts: {
            where: {
              deletedAt: null
            },
            orderBy: {
              createdAt: "asc"
            }
          }
        }
      });

      if (!interaction) {
        return null;
      }

      return {
        interaction: mapInteraction(interaction),
        artifacts: interaction.artifacts.map(mapArtifact),
        mailboxName: interaction.mailbox?.name ?? null,
        mailboxAddress: interaction.mailbox?.emailAddress ?? null,
        queueName: interaction.queue?.name ?? null,
        sourceDisplayName: interaction.source?.displayName ?? null,
        profileName: interaction.profile?.displayName ?? null
      };
    }
  };
}
