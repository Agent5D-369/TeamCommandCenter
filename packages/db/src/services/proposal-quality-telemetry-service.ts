import type { EventLog, ProposalQualityMetrics, ProposalQualityTelemetrySummary } from "@operator-inbox/shared";
import { proposalQualityTelemetrySummarySchema } from "@operator-inbox/shared";
import type { PrismaClient } from "@prisma/client";

type TelemetryProposalRecord = {
  id: string;
  state: string;
  providerKey: string | null;
  modelKey: string | null;
  createdAt: Date;
  reviewedAt: Date | null;
  interaction: {
    sourceThreadKey: string | null;
    queue: {
      key: "Support" | "Sales" | "Ops" | "Leadership";
    } | null;
  };
  draftReplies: Array<{
    approvalState: string;
  }>;
};

function average(values: number[]) {
  if (values.length === 0) {
    return 0;
  }

  return values.reduce((total, value) => total + value, 0) / values.length;
}

function safeRate(numerator: number, denominator: number) {
  if (denominator === 0) {
    return 0;
  }

  return numerator / denominator;
}

function buildMetrics(proposals: TelemetryProposalRecord[], editedProposalIds: Set<string>): ProposalQualityMetrics {
  const approved = proposals.filter((proposal) => proposal.state === "approved");
  const rejected = proposals.filter((proposal) => proposal.state === "rejected");
  const needsClarification = proposals.filter((proposal) => proposal.state === "needs_clarification");
  const approvalDurations = approved
    .filter((proposal) => proposal.reviewedAt)
    .map((proposal) => {
      const reviewedAt = proposal.reviewedAt ?? proposal.createdAt;
      return (reviewedAt.getTime() - proposal.createdAt.getTime()) / (1000 * 60 * 60);
    });
  const proposalsWithDrafts = proposals.filter((proposal) => proposal.draftReplies.length > 0);
  const acceptedDrafts = proposalsWithDrafts.filter((proposal) =>
    proposal.draftReplies.some((draftReply) => draftReply.approvalState === "approved")
  );
  const uniqueThreads = new Set(
    proposals.map((proposal) => proposal.interaction.sourceThreadKey ?? proposal.id)
  );

  return {
    proposalCount: proposals.length,
    approvalRate: safeRate(approved.length, proposals.length),
    editRate: safeRate(
      proposals.filter((proposal) => editedProposalIds.has(proposal.id)).length,
      proposals.length
    ),
    rejectRate: safeRate(rejected.length, proposals.length),
    needsClarificationRate: safeRate(needsClarification.length, proposals.length),
    averageTimeToApprovalHours: average(approvalDurations),
    proposalsPerThread: safeRate(proposals.length, uniqueThreads.size),
    acceptedDraftRate: safeRate(acceptedDrafts.length, proposalsWithDrafts.length)
  };
}

function extractEditedProposalIds(eventLogs: EventLog[]) {
  const editedProposalIds = new Set<string>();

  for (const eventLog of eventLogs) {
    if (eventLog.eventType !== "proposal_item.edited") {
      continue;
    }

    const proposalId = eventLog.payloadJson.proposalId;

    if (typeof proposalId === "string") {
      editedProposalIds.add(proposalId);
    }
  }

  return editedProposalIds;
}

export function summarizeProposalQualityTelemetry(
  tenantId: string,
  tenantSlug: string,
  proposals: TelemetryProposalRecord[],
  eventLogs: EventLog[],
  start: Date | null,
  end: Date | null
): ProposalQualityTelemetrySummary {
  const editedProposalIds = extractEditedProposalIds(eventLogs);
  const overall = buildMetrics(proposals, editedProposalIds);
  const byProvider = Array.from(
    proposals.reduce((groups, proposal) => {
      const key = `${proposal.providerKey ?? "unknown"}::${proposal.modelKey ?? "unknown"}`;
      const existing = groups.get(key);

      if (existing) {
        existing.push(proposal);
      } else {
        groups.set(key, [proposal]);
      }

      return groups;
    }, new Map<string, TelemetryProposalRecord[]>())
  ).map(([key, group]) => {
    const [providerKey, modelKey] = key.split("::");

    return {
      providerKey,
      modelKey: modelKey === "unknown" ? null : modelKey,
      metrics: buildMetrics(group, editedProposalIds),
      proposalCount: group.length
    };
  });
  const byQueue = (["Support", "Sales", "Ops", "Leadership"] as const).map((queue) => {
    const queueProposals = proposals.filter((proposal) => proposal.interaction.queue?.key === queue);

    return {
      queue,
      proposalCount: queueProposals.length,
      approvalRate: safeRate(
        queueProposals.filter((proposal) => proposal.state === "approved").length,
        queueProposals.length
      ),
      rejectRate: safeRate(
        queueProposals.filter((proposal) => proposal.state === "rejected").length,
        queueProposals.length
      ),
      needsClarificationRate: safeRate(
        queueProposals.filter((proposal) => proposal.state === "needs_clarification").length,
        queueProposals.length
      )
    };
  });
  const topProvider = byProvider[0];
  const slowApprovalSignal =
    overall.averageTimeToApprovalHours > 24
      ? `Average time to approval is ${overall.averageTimeToApprovalHours.toFixed(1)}h.`
      : `Average time to approval is ${overall.averageTimeToApprovalHours.toFixed(1)}h across approved proposals.`;
  const recentSignals = [
    topProvider
      ? `${topProvider.providerKey} generated ${topProvider.proposalCount} proposal(s) with ${(topProvider.metrics.approvalRate * 100).toFixed(0)}% approval rate.`
      : "No provider telemetry is available yet.",
    slowApprovalSignal,
    `Edited proposals represent ${(overall.editRate * 100).toFixed(0)}% of proposal volume.`
  ];

  return proposalQualityTelemetrySummarySchema.parse({
    tenantId,
    tenantSlug,
    generatedAt: new Date().toISOString(),
    dateRange: {
      start: start?.toISOString() ?? null,
      end: end?.toISOString() ?? null
    },
    overall,
    byProvider,
    byQueue,
    recentSignals
  });
}

export function createProposalQualityTelemetryService(prisma: PrismaClient) {
  return {
    async getSummary(tenantSlug: string, start?: string | null, end?: string | null) {
      const tenant = await prisma.tenant.findUnique({
        where: {
          slug: tenantSlug
        }
      });

      if (!tenant) {
        throw new Error(`Tenant ${tenantSlug} was not found.`);
      }

      const startDate = start ? new Date(start) : null;
      const endDate = end ? new Date(end) : null;
      const proposalCreatedAtFilter =
        startDate || endDate
          ? {
              ...(startDate ? { gte: startDate } : {}),
              ...(endDate ? { lte: endDate } : {})
            }
          : undefined;
      const eventCreatedAtFilter =
        startDate || endDate
          ? {
              ...(startDate ? { gte: startDate } : {}),
              ...(endDate ? { lte: endDate } : {})
            }
          : undefined;
      const proposals = await prisma.proposal.findMany({
        where: {
          tenantId: tenant.id,
          deletedAt: null,
          ...(proposalCreatedAtFilter ? { createdAt: proposalCreatedAtFilter } : {})
        },
        include: {
          interaction: {
            include: {
              queue: true
            }
          },
          draftReplies: {
            where: {
              deletedAt: null
            }
          }
        },
        orderBy: {
          createdAt: "desc"
        }
      });
      const eventLogs = await prisma.eventLog.findMany({
        where: {
          tenantId: tenant.id,
          eventType: {
            in: ["proposal_item.edited"]
          },
          ...(eventCreatedAtFilter ? { createdAt: eventCreatedAtFilter } : {})
        },
        orderBy: {
          createdAt: "desc"
        }
      });

      return summarizeProposalQualityTelemetry(
        tenant.id,
        tenant.slug,
        proposals as unknown as TelemetryProposalRecord[],
        eventLogs as EventLog[],
        startDate,
        endDate
      );
    }
  };
}
