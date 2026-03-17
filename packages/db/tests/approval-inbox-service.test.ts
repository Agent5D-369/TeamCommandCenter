import { describe, expect, it } from "vitest";
import { createApprovalInboxService } from "../src/services/approval-inbox/approval-inbox-service";

function createFakeApprovalPrisma() {
  const tenant = { id: "tenant_1", slug: "quicklaunch-demo" };
  const queue = { id: "queue_1", key: "Support", name: "Support Queue" };
  const source = { id: "source_1", displayName: "Vault Inbox", kind: "email" };
  const user = { id: "user_1", email: "admin@quicklaunch.demo", fullName: "Demo Admin" };
  const state = {
    interactionStatus: "proposed" as const,
    proposalState: "pending_review" as const,
    proposalItemState: "pending_review" as const,
    proposalItemTargetId: null as string | null,
    tasks: [] as Array<{
      id: string;
      proposalItemId: string | null;
      title: string;
      description: string | null;
      queueId: string | null;
      ownerUserId: string | null;
      dueAt: Date | null;
      deletedAt: null;
    }>,
    processingRuns: [] as Array<{
      id: string;
      tenantId: string;
      idempotencyKey: string;
      status: "running" | "succeeded" | "failed";
      outputJson: Record<string, unknown>;
      attempt: number;
    }>
  };

  function buildProposalDetail() {
    return {
      id: "proposal_1",
      tenantId: tenant.id,
      interactionId: "interaction_1",
      state: state.proposalState,
      summary: "Create support follow-up task",
      rationale: "Seeded test proposal",
      patchSetJson: {},
      riskScore: 0.2,
      createdAt: new Date("2026-03-17T10:00:00.000Z"),
      decisionSummary: null,
      interaction: {
        id: "interaction_1",
        queueId: queue.id,
        sourceThreadKey: "thread_1",
        queue,
        source
      },
      items: [
        {
          id: "item_1",
          proposalId: "proposal_1",
          state: state.proposalItemState,
          operation: "create",
          targetType: "task",
          targetId: state.proposalItemTargetId,
          title: "Create support follow-up task",
          description: "Track the export follow-up.",
          patchJson: {
            payload: {
              title: "Send onboarding export steps"
            }
          },
          riskScore: 0.2,
          receipts: [
            {
              id: "receipt_1",
              sourceExcerpt: "Please send onboarding export steps.",
              artifactLink: null,
              sourceIdentifiersJson: {},
              threadMetadataJson: {},
              messageMetadataJson: {}
            }
          ]
        }
      ],
      draftReplies: [],
      tenant: {
        memberships: [
          {
            user
          }
        ],
        queues: [queue]
      }
    };
  }

  const prisma = {
    $transaction: async <T>(callback: (tx: typeof prisma) => Promise<T>) => callback(prisma),
    tenant: {
      findUnique: async ({ where }: { where: { slug: string } }) =>
        where.slug === tenant.slug ? tenant : null
    },
    proposal: {
      findUnique: async ({ where }: { where: { id: string } }) =>
        where.id === "proposal_1" ? buildProposalDetail() : null,
      findMany: async ({ where }: { where: { tenantId: string; state: string; interaction: { queue: { key: string } } } }) =>
        where.tenantId === tenant.id &&
        where.state === "pending_review" &&
        where.interaction.queue.key === queue.key &&
        state.proposalState === "pending_review"
          ? [buildProposalDetail()]
          : [],
      update: async ({ data }: { where: { id: string }; data: { state?: typeof state.proposalState } }) => {
        if (data.state) {
          state.proposalState = data.state;
        }

        return buildProposalDetail();
      }
    },
    proposalItem: {
      update: async ({
        where,
        data
      }: {
        where: { id: string };
        data: { state?: typeof state.proposalItemState; targetId?: string | null; title?: string; description?: string | null; patchJson?: Record<string, unknown> };
      }) => {
        if (where.id !== "item_1") {
          throw new Error("Unexpected proposal item id");
        }

        if (data.state) {
          state.proposalItemState = data.state;
        }

        if (data.targetId !== undefined) {
          state.proposalItemTargetId = data.targetId;
        }

        return buildProposalDetail().items[0];
      }
    },
    task: {
      findFirst: async ({ where }: { where: { proposalItemId?: string | null; deletedAt?: null } }) =>
        state.tasks.find((task) => task.proposalItemId === where.proposalItemId) ?? null,
      create: async ({
        data
      }: {
        data: {
          proposalItemId: string | null;
          title: string;
          description: string | null;
          queueId: string | null;
          ownerUserId: string | null;
          dueAt: Date | null;
        };
      }) => {
        const created = {
          id: `task_${state.tasks.length + 1}`,
          deletedAt: null,
          proposalItemId: data.proposalItemId,
          title: data.title,
          description: data.description,
          queueId: data.queueId,
          ownerUserId: data.ownerUserId,
          dueAt: data.dueAt
        };
        state.tasks.push(created);
        return created;
      },
      update: async ({
        where,
        data
      }: {
        where: { id: string };
        data: {
          title?: string;
          description?: string | null;
          queueId?: string | null;
          ownerUserId?: string | null;
          dueAt?: Date | null;
        };
      }) => {
        const task = state.tasks.find((candidate) => candidate.id === where.id);

        if (!task) {
          throw new Error("Task not found");
        }

        Object.assign(task, data);
        return task;
      }
    },
    decision: {
      findFirst: async () => null
    },
    draftReply: {
      findFirst: async () => null
    },
    eventLog: {
      create: async ({ data }: { data: Record<string, unknown> }) => data
    },
    interaction: {
      update: async ({ data }: { where: { id: string }; data: { status: typeof state.interactionStatus } }) => {
        state.interactionStatus = data.status;
        return { id: "interaction_1", status: state.interactionStatus };
      }
    },
    processingRun: {
      findUnique: async ({
        where
      }: {
        where: { tenantId_idempotencyKey: { tenantId: string; idempotencyKey: string } };
      }) =>
        state.processingRuns.find(
          (run) =>
            run.tenantId === where.tenantId_idempotencyKey.tenantId &&
            run.idempotencyKey === where.tenantId_idempotencyKey.idempotencyKey
        ) ?? null,
      create: async ({
        data
      }: {
        data: { tenantId: string; idempotencyKey: string; status: "running"; outputJson: Record<string, unknown> };
      }) => {
        const created = {
          id: `run_${state.processingRuns.length + 1}`,
          tenantId: data.tenantId,
          idempotencyKey: data.idempotencyKey,
          status: data.status,
          outputJson: data.outputJson,
          attempt: 1
        };
        state.processingRuns.push(created);
        return created;
      },
      update: async ({
        where,
        data
      }: {
        where: { id: string };
        data: { status?: "running" | "succeeded" | "failed"; outputJson?: Record<string, unknown>; attempt?: { increment: number } };
      }) => {
        const run = state.processingRuns.find((candidate) => candidate.id === where.id);

        if (!run) {
          throw new Error("Run not found");
        }

        if (data.status) {
          run.status = data.status;
        }

        if (data.outputJson) {
          run.outputJson = data.outputJson;
        }

        if (data.attempt) {
          run.attempt += data.attempt.increment;
        }

        return run;
      }
    }
  };

  return { prisma, state };
}

describe("approval inbox service", () => {
  it("creates one Vault task, stays idempotent on repeat approval, and drops the bundle from pending", async () => {
    const { prisma, state } = createFakeApprovalPrisma();
    const service = createApprovalInboxService(prisma as never);

    const firstResult = await service.applyAction({
      proposalId: "proposal_1",
      action: "approve_item",
      itemId: "item_1",
      actorUserId: "user_1",
      actorName: "Demo Admin",
      requiredFields: []
    });

    expect(firstResult.createdRecords).toEqual([{ type: "task", id: "task_1" }]);
    expect(state.tasks).toHaveLength(1);
    expect(state.proposalItemState).toBe("approved");
    expect(state.proposalState).toBe("approved");
    expect(state.interactionStatus).toBe("approved");

    const secondResult = await service.applyAction({
      proposalId: "proposal_1",
      action: "approve_item",
      itemId: "item_1",
      actorUserId: "user_1",
      actorName: "Demo Admin",
      requiredFields: []
    });

    expect(secondResult.message).toContain("No-op");
    expect(secondResult.createdRecords).toEqual([]);
    expect(state.tasks).toHaveLength(1);

    const pendingQueue = await service.listQueueProposals("quicklaunch-demo", "Support");
    expect(pendingQueue).toEqual([]);
  });
});
