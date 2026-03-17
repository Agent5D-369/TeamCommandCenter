"use client";

import { useEffect, useMemo, useState, useTransition } from "react";
import Link from "next/link";
import {
  buildReadyChecklist,
  createDefaultWizardState,
  dashboardQueues,
  type OpsAdminWizardState,
  type QueueName,
  type WizardStep
} from "@operator-inbox/shared/client";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";

const steps: Array<{ id: WizardStep; label: string; blurb: string }> = [
  { id: "tenant_basics", label: "Tenant Basics", blurb: "Name, slug, timezone, and primary admin." },
  { id: "queue_selection", label: "Queues & Stewards", blurb: "Select active queues and initial stewards." },
  { id: "email_path", label: "Email Path", blurb: "Pick the Phase 1 email setup path." },
  { id: "telegram_setup", label: "Telegram Setup", blurb: "Record Telegram placeholder mappings." },
  { id: "owner_mapping", label: "Owner Mapping", blurb: "Define the first operator owner defaults." },
  { id: "approval_policy", label: "Approval Policy", blurb: "Confirm safe governance defaults." },
  { id: "team_operating_charter", label: "Operating Charter", blurb: "Capture the initial working charter." },
  { id: "finish", label: "Ready Checklist", blurb: "Review readiness before go-live." }
];

const telegramModeFields: Array<{
  key: "dmEnabled" | "fullCaptureGroupEnabled" | "mentionOnlyEnabled";
  label: string;
}> = [
  { key: "dmEnabled", label: "DM mode" },
  { key: "fullCaptureGroupEnabled", label: "Full-capture group mode" },
  { key: "mentionOnlyEnabled", label: "Mention-only mode" }
];

const approvalPolicyFields: Array<{
  key:
    | "requireReceiptsForEveryItem"
    | "allowDraftReplyCopyOnly"
    | "enableRiskScoring"
    | "enableNeedsClarification";
  label: string;
}> = [
  { key: "requireReceiptsForEveryItem", label: "Require receipts for every ProposalItem" },
  { key: "allowDraftReplyCopyOnly", label: "Keep draft replies in copy-only mode" },
  { key: "enableRiskScoring", label: "Enable proposal risk scoring" },
  { key: "enableNeedsClarification", label: "Enable Needs Clarification state" }
];

type WizardResponse = {
  ok: boolean;
  state: OpsAdminWizardState;
  persistence: string;
};

export function OpsAdminWizardClient({ tenantSlug }: { tenantSlug: string }) {
  const [state, setState] = useState<OpsAdminWizardState>(() =>
    createDefaultWizardState({
      tenantName: "Loading tenant",
      tenantSlug,
      adminName: "Tenant Admin",
      adminEmail: "admin@example.com"
    })
  );
  const [statusMessage, setStatusMessage] = useState("Loading wizard state...");
  const [persistenceMode, setPersistenceMode] = useState<"loading" | string>("loading");
  const [isPending, startTransition] = useTransition();

  useEffect(() => {
    let ignore = false;

    startTransition(async () => {
      const response = await fetch(`/api/admin/ops-wizard?tenantSlug=${tenantSlug}`);
      const payload = (await response.json()) as WizardResponse;

      if (ignore || !payload.ok) {
        return;
      }

      setState({
        ...payload.state,
        readyChecklist: buildReadyChecklist(payload.state)
      });
      setPersistenceMode(payload.persistence);
      setStatusMessage(`Loaded wizard state for ${tenantSlug}.`);
    });

    return () => {
      ignore = true;
    };
  }, [tenantSlug]);

  const currentStepIndex = steps.findIndex((step) => step.id === state.currentStep);
  const resolvedCurrentStepIndex = currentStepIndex >= 0 ? currentStepIndex : 0;
  const currentStep = steps[resolvedCurrentStepIndex]!;
  const readiness = useMemo(() => buildReadyChecklist(state), [state]);

  async function save(currentStepId: WizardStep, nextStep?: WizardStep) {
    const nextState = {
      ...state,
      currentStep: nextStep ?? currentStepId,
      readyChecklist: buildReadyChecklist({
        ...state,
        currentStep: nextStep ?? currentStepId
      })
    };

    setState(nextState);
    setStatusMessage("Saving wizard state...");

    const response = await fetch("/api/admin/ops-wizard", {
      method: "POST",
      headers: {
        "content-type": "application/json"
      },
      body: JSON.stringify({
        tenantSlug,
        currentStep: nextStep ?? currentStepId,
        state: nextState
      })
    });

    const payload = (await response.json()) as WizardResponse;

    if (!payload.ok) {
      setStatusMessage("Save failed. Check database connectivity.");
      return;
    }

    setState({
      ...payload.state,
      readyChecklist: buildReadyChecklist(payload.state)
    });
    setPersistenceMode(payload.persistence);
    setStatusMessage("Wizard state saved.");
  }

  function toggleQueue(queue: QueueName) {
    setState((previous) => {
      const selectedQueues = previous.selectedQueues.includes(queue)
        ? previous.selectedQueues.filter((value) => value !== queue)
        : [...previous.selectedQueues, queue];
      const queueStewards = selectedQueues.map((selectedQueue) => {
        const existing = previous.queueStewards.find((steward) => steward.queueKey === selectedQueue);

        return (
          existing ?? {
            queueKey: selectedQueue,
            stewardName: previous.adminName,
            stewardEmail: previous.adminEmail
          }
        );
      });

      return {
        ...previous,
        selectedQueues,
        queueStewards,
        readyChecklist: buildReadyChecklist({
          ...previous,
          selectedQueues,
          queueStewards
        })
      };
    });
  }

  function renderCurrentStep() {
    switch (state.currentStep) {
      case "tenant_basics":
        return (
          <div className="grid gap-4 md:grid-cols-2">
            <label className="grid gap-2">
              <span className="text-sm font-medium text-stone-700">Tenant name</span>
              <input
                className="rounded-xl border border-stone-300 bg-white/80 px-4 py-3"
                value={state.tenantName}
                onChange={(event) => setState({ ...state, tenantName: event.target.value })}
              />
            </label>
            <label className="grid gap-2">
              <span className="text-sm font-medium text-stone-700">Tenant slug</span>
              <input
                className="rounded-xl border border-stone-300 bg-white/80 px-4 py-3"
                value={state.tenantSlug}
                onChange={(event) => setState({ ...state, tenantSlug: event.target.value })}
              />
            </label>
            <label className="grid gap-2">
              <span className="text-sm font-medium text-stone-700">Admin name</span>
              <input
                className="rounded-xl border border-stone-300 bg-white/80 px-4 py-3"
                value={state.adminName}
                onChange={(event) => setState({ ...state, adminName: event.target.value })}
              />
            </label>
            <label className="grid gap-2">
              <span className="text-sm font-medium text-stone-700">Admin email</span>
              <input
                className="rounded-xl border border-stone-300 bg-white/80 px-4 py-3"
                value={state.adminEmail}
                onChange={(event) => setState({ ...state, adminEmail: event.target.value })}
              />
            </label>
          </div>
        );
      case "queue_selection":
        return (
          <div className="space-y-4">
            <div className="grid gap-3 md:grid-cols-2">
              {dashboardQueues.map((queue) => (
                <label
                  key={queue}
                  className="flex items-center justify-between rounded-2xl border border-stone-300 bg-white/80 px-4 py-3"
                >
                  <span className="font-medium">{queue}</span>
                  <input
                    checked={state.selectedQueues.includes(queue)}
                    onChange={() => toggleQueue(queue)}
                    type="checkbox"
                  />
                </label>
              ))}
            </div>
            <div className="grid gap-3">
              {state.queueStewards.map((steward) => (
                <div
                  key={steward.queueKey}
                  className="grid gap-3 rounded-2xl border border-stone-200 bg-white/70 p-4 md:grid-cols-3"
                >
                  <div className="font-medium">{steward.queueKey}</div>
                  <input
                    className="rounded-xl border border-stone-300 bg-white/80 px-4 py-3"
                    value={steward.stewardName}
                    onChange={(event) =>
                      setState({
                        ...state,
                        queueStewards: state.queueStewards.map((item) =>
                          item.queueKey === steward.queueKey
                            ? { ...item, stewardName: event.target.value }
                            : item
                        )
                      })
                    }
                  />
                  <input
                    className="rounded-xl border border-stone-300 bg-white/80 px-4 py-3"
                    value={steward.stewardEmail ?? ""}
                    onChange={(event) =>
                      setState({
                        ...state,
                        queueStewards: state.queueStewards.map((item) =>
                          item.queueKey === steward.queueKey
                            ? { ...item, stewardEmail: event.target.value }
                            : item
                        )
                      })
                    }
                  />
                </div>
              ))}
            </div>
          </div>
        );
      case "email_path":
        return (
          <div className="space-y-4">
            <div className="grid gap-3 md:grid-cols-2">
              {[
                ["forwarding", "Vault Inbox forwarding / CC / BCC"],
                ["gmail_oauth_readonly", "Gmail / Google Workspace read-only"]
              ].map(([value, label]) => (
                <button
                  className={`rounded-2xl border px-4 py-4 text-left ${
                    state.emailPathSelection === value
                      ? "border-emerald-700 bg-emerald-50"
                      : "border-stone-300 bg-white/70"
                  }`}
                  key={value}
                  onClick={() =>
                    setState({
                      ...state,
                      emailPathSelection: value as OpsAdminWizardState["emailPathSelection"],
                      gmailStatusPlaceholder:
                        value === "gmail_oauth_readonly" ? "pending" : "not_configured",
                      forwardingAddressConfirmed: value === "forwarding"
                    })
                  }
                  type="button"
                >
                  <div className="font-medium">{label}</div>
                  <div className="mt-2 text-sm text-stone-600">
                    {value === "forwarding"
                      ? "Recommended v1 default for a done-with-you install."
                      : "Read-only path placeholder for Google Workspace onboarding."}
                  </div>
                </button>
              ))}
            </div>
            <div className="grid gap-3 md:grid-cols-2">
              <div className="rounded-2xl border border-stone-300 bg-white/70 p-4">
                <div className="text-xs uppercase tracking-[0.25em] text-stone-500">
                  Vault inbox
                </div>
                <div className="mt-2 font-medium">{state.vaultInboxAddress}</div>
                <div className="text-sm text-stone-600">{state.vaultInboxRoute}</div>
              </div>
              <label className="flex items-center justify-between rounded-2xl border border-stone-300 bg-white/70 p-4">
                <span className="font-medium">Forwarding placeholder confirmed</span>
                <input
                  checked={state.forwardingAddressConfirmed}
                  onChange={(event) =>
                    setState({ ...state, forwardingAddressConfirmed: event.target.checked })
                  }
                  type="checkbox"
                />
              </label>
            </div>
          </div>
        );
      case "telegram_setup":
        return (
          <div className="space-y-4">
            <label className="grid gap-2">
              <span className="text-sm font-medium text-stone-700">Bot username placeholder</span>
              <input
                className="rounded-xl border border-stone-300 bg-white/80 px-4 py-3"
                value={state.telegram.botUsernamePlaceholder}
                onChange={(event) =>
                  setState({
                    ...state,
                    telegram: {
                      ...state.telegram,
                      botUsernamePlaceholder: event.target.value
                    }
                  })
                }
              />
            </label>
            <div className="grid gap-3 md:grid-cols-3">
              {telegramModeFields.map(({ key, label }) => (
                <label
                  className="flex items-center justify-between rounded-2xl border border-stone-300 bg-white/70 px-4 py-3"
                  key={key}
                >
                  <span>{label}</span>
                  <input
                    checked={state.telegram[key]}
                    onChange={(event) =>
                      setState({
                        ...state,
                        telegram: {
                          ...state.telegram,
                          [key]: event.target.checked
                        }
                      })
                    }
                    type="checkbox"
                  />
                </label>
              ))}
            </div>
          </div>
        );
      case "owner_mapping":
        return (
          <div className="grid gap-4 md:grid-cols-2">
            <label className="grid gap-2">
              <span className="text-sm font-medium text-stone-700">Default owner name</span>
              <input
                className="rounded-xl border border-stone-300 bg-white/80 px-4 py-3"
                value={state.ownerMapping.defaultOwnerName}
                onChange={(event) =>
                  setState({
                    ...state,
                    ownerMapping: {
                      ...state.ownerMapping,
                      defaultOwnerName: event.target.value
                    }
                  })
                }
              />
            </label>
            <label className="grid gap-2">
              <span className="text-sm font-medium text-stone-700">Default owner email</span>
              <input
                className="rounded-xl border border-stone-300 bg-white/80 px-4 py-3"
                value={state.ownerMapping.defaultOwnerEmail}
                onChange={(event) =>
                  setState({
                    ...state,
                    ownerMapping: {
                      ...state.ownerMapping,
                      defaultOwnerEmail: event.target.value
                    }
                  })
                }
              />
            </label>
          </div>
        );
      case "approval_policy":
        return (
          <div className="space-y-4">
            <select
              className="rounded-xl border border-stone-300 bg-white/80 px-4 py-3"
              onChange={(event) =>
                setState({
                  ...state,
                  approvalPolicy: {
                    ...state.approvalPolicy,
                    mode: event.target.value as OpsAdminWizardState["approvalPolicy"]["mode"]
                  }
                })
              }
              value={state.approvalPolicy.mode}
            >
              <option value="human_required">Human approval required</option>
              <option value="human_required_with_batching">Human approval with batching</option>
            </select>
            {approvalPolicyFields.map(({ key, label }) => (
              <label
                className="flex items-center justify-between rounded-2xl border border-stone-300 bg-white/70 px-4 py-3"
                key={key}
              >
                <span>{label}</span>
                <input
                  checked={state.approvalPolicy[key]}
                  onChange={(event) =>
                    setState({
                      ...state,
                      approvalPolicy: {
                        ...state.approvalPolicy,
                        [key]: event.target.checked
                      }
                    })
                  }
                  type="checkbox"
                />
              </label>
            ))}
          </div>
        );
      case "team_operating_charter":
        return (
          <textarea
            className="min-h-52 w-full rounded-2xl border border-stone-300 bg-white/80 px-4 py-4"
            onChange={(event) => setState({ ...state, teamOperatingCharter: event.target.value })}
            value={state.teamOperatingCharter}
          />
        );
      case "finish":
        return (
          <div className="space-y-4">
            {readiness.map((item) => (
              <div
                className="flex items-start justify-between rounded-2xl border border-stone-300 bg-white/75 px-4 py-4"
                key={item.id}
              >
                <div>
                  <div className="font-medium">{item.label}</div>
                  <div className="text-sm text-stone-600">{item.detail}</div>
                </div>
                <Badge variant={item.ready ? "default" : "secondary"}>
                  {item.ready ? "Ready" : "Needs setup"}
                </Badge>
              </div>
            ))}
          </div>
        );
    }
  }

  return (
    <main className="dashboard-shell">
      <section className="mx-auto flex max-w-7xl flex-col gap-6">
        <div className="glass-card flex flex-col gap-4 p-6">
          <div className="flex flex-col gap-3 md:flex-row md:items-end md:justify-between">
            <div>
              <Badge>Ops Admin Wizard</Badge>
              <h1 className="mt-3 text-4xl font-semibold text-stone-900">Done-with-you tenant setup</h1>
              <p className="mt-2 max-w-3xl text-base text-stone-700">
                Practical step-by-step onboarding for QuickLaunch-managed installs. This keeps
                tenant setup consistent, reduces implementation drift, and surfaces a go-live
                readiness checklist before activation.
              </p>
            </div>
            <div className="rounded-2xl border border-stone-300 bg-white/70 px-4 py-4 text-sm text-stone-700">
              <div>Tenant: {tenantSlug}</div>
              <div>Persistence: {persistenceMode}</div>
              <div>Status: {statusMessage}</div>
            </div>
          </div>
          <Link className="text-sm font-medium text-emerald-800" href="/">
            Back to dashboard
          </Link>
        </div>

        <div className="grid gap-6 xl:grid-cols-[280px_minmax(0,1fr)_320px]">
          <Card>
            <CardHeader>
              <CardDescription>Setup steps</CardDescription>
              <CardTitle>Wizard flow</CardTitle>
            </CardHeader>
            <CardContent className="space-y-3">
              {steps.map((step, index) => (
                <button
                  className={`w-full rounded-2xl border px-4 py-3 text-left ${
                    step.id === state.currentStep
                      ? "border-emerald-700 bg-emerald-50"
                      : "border-stone-300 bg-white/70"
                  }`}
                  key={step.id}
                  onClick={() => setState({ ...state, currentStep: step.id })}
                  type="button"
                >
                  <div className="text-xs uppercase tracking-[0.2em] text-stone-500">
                    Step {index + 1}
                  </div>
                  <div className="mt-1 font-medium">{step.label}</div>
                  <div className="mt-1 text-sm text-stone-600">{step.blurb}</div>
                </button>
              ))}
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardDescription>{currentStep.blurb}</CardDescription>
              <CardTitle>{currentStep.label}</CardTitle>
            </CardHeader>
            <CardContent className="space-y-6">
              {renderCurrentStep()}
              <div className="flex flex-wrap items-center justify-between gap-3">
                <button
                  className="rounded-xl border border-stone-300 px-4 py-3 text-sm font-medium"
                  disabled={resolvedCurrentStepIndex <= 0 || isPending}
                  onClick={() =>
                    setState({
                      ...state,
                      currentStep: steps[Math.max(resolvedCurrentStepIndex - 1, 0)]!.id
                    })
                  }
                  type="button"
                >
                  Previous
                </button>
                <div className="flex gap-3">
                  <button
                    className="rounded-xl border border-emerald-700 px-4 py-3 text-sm font-medium text-emerald-900"
                    disabled={isPending}
                    onClick={() => void save(state.currentStep)}
                    type="button"
                  >
                    Save step
                  </button>
                  <button
                    className="rounded-xl bg-emerald-800 px-4 py-3 text-sm font-medium text-white"
                    disabled={isPending}
                    onClick={() =>
                      void save(
                        state.currentStep,
                        steps[Math.min(resolvedCurrentStepIndex + 1, steps.length - 1)]!.id
                      )
                    }
                    type="button"
                  >
                    Save & continue
                  </button>
                </div>
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardDescription>Go-live readiness</CardDescription>
              <CardTitle>Ready checklist</CardTitle>
            </CardHeader>
            <CardContent className="space-y-3 text-sm text-stone-700">
              {readiness.map((item) => (
                <div
                  className="rounded-2xl border border-stone-300 bg-white/70 px-4 py-3"
                  key={item.id}
                >
                  <div className="flex items-center justify-between gap-3">
                    <span className="font-medium">{item.label}</span>
                    <Badge variant={item.ready ? "default" : "secondary"}>
                      {item.ready ? "Ready" : "Open"}
                    </Badge>
                  </div>
                  <div className="mt-2 text-xs text-stone-600">{item.detail}</div>
                </div>
              ))}
            </CardContent>
          </Card>
        </div>
      </section>
    </main>
  );
}
