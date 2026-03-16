import type { Prisma, PrismaClient } from "@prisma/client";
import type { ProcessingRun } from "@operator-inbox/shared";
import { mapProcessingRun } from "../mappers";

type StartRunInput = {
  tenantId: string;
  idempotencyKey: string;
  runType:
    | "ingest"
    | "normalize"
    | "proposal_generate"
    | "approval_apply"
    | "reprocess"
    | "retry"
    | "seed";
  sourceId?: string | null;
  mailboxId?: string | null;
  interactionId?: string | null;
  proposalId?: string | null;
  inputJson?: Record<string, unknown>;
};

export function createProcessingRunRepository(prisma: PrismaClient) {
  const toJson = (value: Record<string, unknown>): Prisma.InputJsonValue =>
    value as Prisma.InputJsonValue;

  return {
    async findByIdempotencyKey(tenantId: string, idempotencyKey: string): Promise<ProcessingRun | null> {
      const run = await prisma.processingRun.findUnique({
        where: {
          tenantId_idempotencyKey: {
            tenantId,
            idempotencyKey
          }
        }
      });

      return run ? mapProcessingRun(run) : null;
    },

    async startRun(input: StartRunInput): Promise<ProcessingRun> {
      const existing = await prisma.processingRun.findUnique({
        where: {
          tenantId_idempotencyKey: {
            tenantId: input.tenantId,
            idempotencyKey: input.idempotencyKey
          }
        }
      });

      if (existing) {
        return mapProcessingRun(existing);
      }

      const run = await prisma.processingRun.create({
        data: {
          tenantId: input.tenantId,
          idempotencyKey: input.idempotencyKey,
          runType: input.runType,
          status: "queued",
          sourceId: input.sourceId ?? null,
          mailboxId: input.mailboxId ?? null,
          interactionId: input.interactionId ?? null,
          proposalId: input.proposalId ?? null,
          inputJson: toJson(input.inputJson ?? {}),
          outputJson: toJson({})
        }
      });

      return mapProcessingRun(run);
    },

    async markRunStarted(runId: string): Promise<ProcessingRun> {
      const run = await prisma.processingRun.update({
        where: {
          id: runId
        },
        data: {
          status: "running",
          startedAt: new Date()
        }
      });

      return mapProcessingRun(run);
    },

    async markRunFinished(
      runId: string,
      status: "succeeded" | "failed" | "canceled" | "idempotent_skip",
      outputJson: Record<string, unknown>,
      errorCode?: string,
      errorMessage?: string,
      interactionId?: string
    ): Promise<ProcessingRun> {
      const run = await prisma.processingRun.update({
        where: { id: runId },
        data: {
          status,
          outputJson: toJson(outputJson),
          errorCode: errorCode ?? null,
          errorMessage: errorMessage ?? null,
          interactionId: interactionId ?? null,
          finishedAt: new Date()
        }
      });

      return mapProcessingRun(run);
    }
  };
}
