import type { PrismaClient } from "@prisma/client";
import type { Proposal, ProposalProviderInput, ProposalProviderOutput } from "@operator-inbox/shared";
import {
  createDefaultKnowledgeBase,
  createDefaultTenantPreferences,
  knowledgeBaseStateSchema,
  providerOutputSchema,
  tenantPreferencesSchema
} from "@operator-inbox/shared";
import {
  mapArtifact,
  mapInteraction,
  mapMemoryCard,
  mapProfile,
  mapSystemSetting,
  mapTenantConfigVersion
} from "../../mappers";
import { createDraftReplyRepository } from "../../repositories/draft-reply-repository";
import { createInteractionRepository } from "../../repositories/interaction-repository";
import { createProcessingRunRepository } from "../../repositories/processing-run-repository";
import { createProposalRepository } from "../../repositories/proposal-repository";
import { createRolloutControlsService } from "../rollout-controls-service";
import type { ProviderGateway } from "./provider-gateway";
import { createDefaultProposalProviderGateway } from "./provider-factory";

type BuildProviderInputResult = ProposalProviderInput & {
  tenantId: string;
};

type GeneratedProposalResult = {
  proposal: Proposal;
  providerOutput: ProposalProviderOutput;
};

function estimateUsageTokens(input: ProposalProviderInput, output?: ProposalProviderOutput) {
  const serialized = `${JSON.stringify(input)}${output ? JSON.stringify(output) : ""}`;
  return Math.max(1, Math.ceil(serialized.length / 4));
}

async function buildProviderInput(
  prisma: PrismaClient,
  interactionId: string
): Promise<BuildProviderInputResult> {
  const interaction = await prisma.interaction.findUnique({
    where: {
      id: interactionId
    },
    include: {
      artifacts: {
        where: {
          deletedAt: null
        }
      },
      tenant: {
        include: {
          currentConfigVersion: true,
          systemSettings: {
            where: {
              deletedAt: null
            }
          },
          memoryCards: {
            where: {
              deletedAt: null
            },
            orderBy: {
              createdAt: "desc"
            },
            take: 10
          },
          profiles: {
            where: {
              deletedAt: null
            },
            take: 10
          }
        }
      }
    }
  });

  if (!interaction) {
    throw new Error(`Interaction ${interactionId} was not found.`);
  }

  const relatedInteractionsWhere: {
    tenantId: string;
    deletedAt: null;
    id: { not: string };
    sourceThreadKey?: string;
  } = {
    tenantId: interaction.tenantId,
    deletedAt: null,
    id: {
      not: interaction.id
    }
  };

  if (interaction.sourceThreadKey) {
    relatedInteractionsWhere.sourceThreadKey = interaction.sourceThreadKey;
  }

  const relatedInteractions = await prisma.interaction.findMany({
    where: relatedInteractionsWhere,
    orderBy: {
      createdAt: "desc"
    },
    take: 5
  });

  return {
    tenantId: interaction.tenantId,
    interaction: mapInteraction(interaction),
    artifacts: interaction.artifacts.map(mapArtifact),
    tenantPrefs: {
      defaultTimezone: interaction.tenant.defaultTimezone,
      releaseChannel: interaction.tenant.releaseChannel
    },
    operatorPreferences: tenantPreferencesSchema.parse(
      interaction.tenant.systemSettings.find((setting) => setting.key === "tenant_preferences")?.valueJson ??
        createDefaultTenantPreferences(interaction.tenant.name, interaction.tenant.defaultTimezone)
    ),
    vaultContext: {
      tenantConfigVersion: interaction.tenant.currentConfigVersion
        ? mapTenantConfigVersion(interaction.tenant.currentConfigVersion)
        : null,
      relevantProfiles: interaction.tenant.profiles.map(mapProfile),
      systemSettings: interaction.tenant.systemSettings.map(mapSystemSetting)
    },
    knowledgeContext: {
      memoryCards: interaction.tenant.memoryCards.map(mapMemoryCard),
      relatedInteractions: relatedInteractions.map(mapInteraction),
      knowledgeBaseEntries: knowledgeBaseStateSchema.parse(
        interaction.tenant.systemSettings.find((setting) => setting.key === "tenant_knowledge_base")?.valueJson ??
          createDefaultKnowledgeBase(interaction.tenant.name)
      ).entries.filter((entry) => entry.status === "active"),
      routingHints: Object.entries(
        tenantPreferencesSchema.parse(
          interaction.tenant.systemSettings.find((setting) => setting.key === "tenant_preferences")?.valueJson ??
            createDefaultTenantPreferences(interaction.tenant.name, interaction.tenant.defaultTimezone)
        ).defaultQueueMappings
      ).map(([channel, defaultQueue]) => ({
        channel,
        defaultQueue
      }))
    }
  };
}

async function callProviderWithRetry(
  provider: ProviderGateway,
  input: ProposalProviderInput,
  maxAttempts = 2
) {
  let lastError: unknown;

  for (let attempt = 1; attempt <= maxAttempts; attempt += 1) {
    try {
      const output = await provider.generateProposal(input);
      return providerOutputSchema.parse(output);
    } catch (error) {
      lastError = error;
    }
  }

  throw lastError instanceof Error ? lastError : new Error("Provider failed after retries.");
}

function mapOutputToRepositoryInput(
  tenantId: string,
  interactionId: string,
  originRunId: string,
  provider: ProviderGateway,
  output: ProposalProviderOutput
) {
  return {
    tenantId,
    interactionId,
    originRunId,
    summary: output.summary,
    rationale: output.rationaleSummary,
    patchSetJson: {
      providerOutput: output
    },
    riskScore: output.riskScore,
    qualityScore: output.confidence,
    confidence: output.confidence,
    extractedEntities: output.extractedEntities,
    riskReasons: output.riskReasons,
    generatedAt: output.generatedAt,
    providerKey: provider.key,
    modelKey: provider.modelKey,
    items: output.proposalPatchSet.map((item) => ({
      category: item.category,
      operation: item.operation,
      targetType: item.targetType,
      targetId: item.targetId ?? null,
      title: item.title,
      description: item.description ?? null,
      patchJson: {
        payload: item.patch
      },
      state: "pending_review" as const,
      riskScore: item.riskScore,
      qualityScore: item.confidence,
      confidence: item.confidence,
      rationaleSummary: item.rationaleSummary,
      extractedEntities: item.extractedEntities as Array<Record<string, unknown>>,
      riskFlags: item.riskFlags as Array<Record<string, unknown>>,
      generatedAt: item.generatedAt,
      receipts: item.receipts.map((receipt) => ({
        interactionId: receipt.interactionId ?? null,
        artifactId: receipt.artifactId ?? null,
        sourceExcerpt: receipt.sourceExcerpt ?? null,
        sourceIdentifiersJson: receipt.sourceIdentifiersJson,
        artifactLink: receipt.artifactLink ?? null,
        threadMetadataJson: receipt.threadMetadataJson ?? {},
        messageMetadataJson: receipt.messageMetadataJson ?? {}
      }))
    }))
  };
}

export function createProposalEngineService(
  prisma: PrismaClient,
  provider: ProviderGateway = createDefaultProposalProviderGateway()
) {
  const proposalRepository = createProposalRepository(prisma);
  const processingRunRepository = createProcessingRunRepository(prisma);
  const draftReplyRepository = createDraftReplyRepository(prisma);
  const interactionRepository = createInteractionRepository(prisma);
  const rolloutControls = createRolloutControlsService(prisma);

  return {
    async queueProposalGeneration(interactionId: string) {
      const interaction = await interactionRepository.getById(interactionId);

      if (!interaction) {
        throw new Error(`Interaction ${interactionId} was not found.`);
      }

      return processingRunRepository.startRun({
        tenantId: interaction.tenantId,
        sourceId: interaction.sourceId,
        mailboxId: interaction.mailboxId ?? null,
        interactionId: interaction.id,
        idempotencyKey: `proposal:${interaction.id}`,
        runType: "proposal_generate",
        inputJson: {
          interactionId: interaction.id
        }
      });
    },

    async generateForInteraction(interactionId: string, runId?: string): Promise<GeneratedProposalResult> {
      const input = await buildProviderInput(prisma, interactionId);
      let providerUsageRecorded = false;
      const run =
        runId
          ? await processingRunRepository.markRunStarted(runId)
          : await processingRunRepository.startRun({
              tenantId: input.tenantId,
              sourceId: input.interaction.sourceId,
              mailboxId: input.interaction.mailboxId ?? null,
              interactionId,
              idempotencyKey: `proposal:${interactionId}`,
              runType: "proposal_generate",
              inputJson: {
                interactionId
              }
            });

      try {
        const providerOutput = await callProviderWithRetry(provider, input);
        await rolloutControls.recordUsage(input.tenantId, [
          {
            metricKey: "model_requests",
            amount: 1
          },
          {
            metricKey: "model_tokens",
            amount: estimateUsageTokens(input, providerOutput),
            unit: "tokens"
          }
        ]);
        providerUsageRecorded = true;
        const proposal = await proposalRepository.createProposalPatchSet(
          mapOutputToRepositoryInput(input.tenantId, interactionId, run.id, provider, providerOutput)
        );

        if (providerOutput.draftReply) {
          await draftReplyRepository.createPendingReview({
            tenantId: input.tenantId,
            interactionId,
            proposalId: proposal.id,
            subject: providerOutput.draftReply.subject ?? null,
            bodyText: providerOutput.draftReply.bodyText,
            copyOnlyMode: providerOutput.draftReply.copyOnlyMode
          });
        }

        await prisma.eventLog.create({
          data: {
            tenantId: input.tenantId,
            entityType: "proposal",
            entityId: proposal.id,
            eventType: "proposal.generated",
            actorType: "provider",
            payloadJson: {
              interactionId,
              providerKey: provider.key,
              modelKey: provider.modelKey,
              riskScore: providerOutput.riskScore
            }
          }
        });

        await prisma.interaction.update({
          where: {
            id: interactionId
          },
          data: {
            status: "proposed",
            summary: providerOutput.summary
          }
        });

        await rolloutControls.recordUsage(input.tenantId, [
          {
            metricKey: "proposals_generated",
            amount: 1
          },
          {
            metricKey: "proposal_items_generated",
            amount: providerOutput.proposalPatchSet.length
          }
        ]);

        await processingRunRepository.markRunFinished(
          run.id,
          "succeeded",
          {
            proposalId: proposal.id,
            providerKey: provider.key,
            itemCount: providerOutput.proposalPatchSet.length
          },
          undefined,
          undefined,
          interactionId
        );

        return {
          proposal,
          providerOutput
        };
      } catch (error) {
        if (!providerUsageRecorded) {
          await rolloutControls.recordUsage(input.tenantId, [
            {
              metricKey: "model_requests",
              amount: 1
            },
            {
              metricKey: "model_tokens",
              amount: estimateUsageTokens(input),
              unit: "tokens"
            }
          ]);
        }
        await processingRunRepository.markRunFinished(
          run.id,
          "failed",
          {
            interactionId
          },
          "proposal_generation_failed",
          error instanceof Error ? error.message : "Proposal generation failed.",
          interactionId
        );

        await prisma.eventLog.create({
          data: {
            tenantId: input.tenantId,
            entityType: "processing_run",
            entityId: run.id,
            eventType: "proposal.generation_failed",
            actorType: "system",
            payloadJson: {
              interactionId,
              error: error instanceof Error ? error.message : "Unknown provider error"
            }
          }
        });

        throw error;
      }
    },

    async processQueuedProposalRuns(limit = 10) {
      const queuedRuns = await prisma.processingRun.findMany({
        where: {
          runType: "proposal_generate",
          status: "queued"
        },
        orderBy: {
          createdAt: "asc"
        },
        take: limit
      });

      const results: Array<{ runId: string; proposalId: string | null }> = [];

      for (const run of queuedRuns) {
        if (!run.interactionId) {
          continue;
        }

        const generated = await this.generateForInteraction(run.interactionId, run.id);
        results.push({
          runId: run.id,
          proposalId: generated.proposal.id
        });
      }

      return results;
    },

    async processSeededInteractionsForTenant(tenantSlug: string) {
      const tenant = await prisma.tenant.findUnique({
        where: {
          slug: tenantSlug
        }
      });

      if (!tenant) {
        throw new Error(`Tenant ${tenantSlug} was not found.`);
      }

      const interactions = await prisma.interaction.findMany({
        where: {
          tenantId: tenant.id,
          deletedAt: null
        },
        orderBy: {
          createdAt: "asc"
        }
      });

      const generated: GeneratedProposalResult[] = [];

      for (const interaction of interactions) {
        generated.push(await this.generateForInteraction(interaction.id));
      }

      return generated;
    }
  };
}
