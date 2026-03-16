import type { QueueName } from "./domain";

export type WorkerStatusInput = {
  appVersion: string;
  appEnv: string;
  releaseChannel: string;
  demoMode: boolean;
  proposalRunsProcessed?: number;
  lastProposalRunAt?: string | null;
  lastError?: string | null;
};

export function buildWorkerStatus(input: WorkerStatusInput) {
  return {
    ok: true,
    service: "worker",
    ...input
  };
}

export function getDemoDashboardSnapshot(demoMode: boolean) {
  return {
    tenantName: demoMode ? "QuickLaunch Demo Tenant" : "Demo disabled",
    approvalInbox: {
      pendingCount: demoMode ? 8 : 0
    },
    queueDepths: {
      Support: demoMode ? 5 : 0,
      Sales: demoMode ? 3 : 0,
      Ops: demoMode ? 4 : 0,
      Leadership: demoMode ? 1 : 0
    } satisfies Record<QueueName, number>,
    latestProposalSummary: demoMode
      ? "Proposal patch set drafted from inbound email thread with receipt placeholders attached."
      : "Enable DEMO_MODE=true to load seeded local placeholder content."
  };
}
