"use client";

import { useEffect, useState, useTransition } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import type {
  ApprovalAction,
  ApprovalActionResult,
  ApprovalProposalDetail
} from "@operator-inbox/shared/client";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";

type DetailResponse = {
  ok: boolean;
  proposal: ApprovalProposalDetail;
};

type ActionResponse = {
  ok: boolean;
  result: ApprovalActionResult;
};

type ApprovalActionInput = Omit<ApprovalAction, "proposalId" | "requiredFields"> & {
  requiredFields?: string[];
};

function riskVariant(riskLevel: ApprovalProposalDetail["riskLevel"]) {
  if (riskLevel === "high") {
    return "warm" as const;
  }

  if (riskLevel === "medium") {
    return "secondary" as const;
  }

  return "default" as const;
}

export function ProposalDetailClient({
  proposalId,
  tenantSlug
}: {
  proposalId: string;
  tenantSlug: string;
}) {
  const router = useRouter();
  const [proposal, setProposal] = useState<ApprovalProposalDetail | null>(null);
  const [statusMessage, setStatusMessage] = useState("Loading proposal detail...");
  const [activeActionKey, setActiveActionKey] = useState<string | null>(null);
  const [, startTransition] = useTransition();

  async function loadProposal() {
    const response = await fetch(`/api/approval-inbox/${proposalId}`);
    const payload = (await response.json()) as DetailResponse;

    if (!payload.ok) {
      setStatusMessage("Failed to load proposal detail.");
      return;
    }

    setProposal(payload.proposal);
    setStatusMessage(`Loaded proposal ${proposalId}.`);
  }

  useEffect(() => {
    startTransition(async () => {
      await loadProposal();
    });
  }, [proposalId]);

  async function runAction(action: ApprovalActionInput) {
    const actionKey = `${action.action}:${action.itemId ?? "all"}`;

    if (activeActionKey) {
      return;
    }

    setActiveActionKey(actionKey);
    setStatusMessage(`Applying ${action.action.replace(/_/g, " ")}...`);

    try {
      const response = await fetch(`/api/approval-inbox/${proposalId}/action`, {
        method: "POST",
        headers: {
          "content-type": "application/json"
        },
        body: JSON.stringify({
          ...action,
          actorName: "Demo Admin"
        })
      });
      const payload = (await response.json()) as ActionResponse;

      if (!payload.ok) {
        setStatusMessage("Approval action failed.");
        return;
      }

      setStatusMessage(payload.result.message);
      await loadProposal();
      router.refresh();
    } catch {
      setStatusMessage("Approval action failed.");
    } finally {
      setActiveActionKey(null);
    }
  }

  if (!proposal) {
    return (
      <main className="dashboard-shell">
        <section className="mx-auto max-w-5xl rounded-2xl border border-stone-300 bg-white/70 px-6 py-8 text-stone-700">
          {statusMessage}
        </section>
      </main>
    );
  }

  return (
    <main className="dashboard-shell">
      <section className="mx-auto flex max-w-7xl flex-col gap-6">
        <div className="glass-card flex flex-col gap-4 p-6">
          <div className="flex flex-col gap-3 md:flex-row md:items-end md:justify-between">
            <div>
              <Badge>Proposal Detail</Badge>
              <h1 className="mt-3 text-4xl font-semibold text-stone-900">{proposal.summary}</h1>
              <p className="mt-2 max-w-3xl text-base text-stone-700">
                Review each proposed patch, compare the original AI suggestion with the final human
                edit, and apply only the changes that should enter the Vault.
              </p>
            </div>
            <div className="rounded-2xl border border-stone-300 bg-white/70 px-4 py-4 text-sm text-stone-700">
              <div>Status: {proposal.status}</div>
              <div>Queue: {proposal.queueLabel}</div>
              <div>Source: {proposal.sourceLabel}</div>
              <div>{statusMessage}</div>
            </div>
          </div>
          <div className="flex flex-wrap gap-3">
            <Link
              className="text-sm font-medium text-emerald-800"
              href={`/approval-inbox?tenant=${tenantSlug}&queue=${proposal.queue}`}
            >
              Back to Approval Inbox
            </Link>
            <Link
              className="text-sm font-medium text-emerald-800"
              href={`/interactions/${proposal.interactionId}?tenant=${tenantSlug}`}
            >
              Open source Interaction
            </Link>
          </div>
        </div>

        <div className="grid gap-6 xl:grid-cols-[minmax(0,1fr)_320px]">
          <div className="space-y-6">
            <Card>
              <CardHeader>
                <CardDescription>Proposal controls</CardDescription>
                <CardTitle>Approval actions</CardTitle>
              </CardHeader>
              <CardContent className="flex flex-wrap gap-3">
                <button
                  className="rounded-xl bg-emerald-800 px-4 py-3 text-sm font-medium text-white"
                  data-testid="approve-all-button"
                  disabled={Boolean(activeActionKey)}
                  onClick={() => void runAction({ action: "approve_all" })}
                  type="button"
                >
                  Approve all
                </button>
                <button
                  className="rounded-xl border border-stone-300 px-4 py-3 text-sm font-medium"
                  disabled={Boolean(activeActionKey)}
                  onClick={() => void runAction({ action: "batch_low_risk_thread" })}
                  type="button"
                >
                  Approve all low-risk items in thread
                </button>
                <button
                  className="rounded-xl border border-stone-300 px-4 py-3 text-sm font-medium"
                  disabled={Boolean(activeActionKey)}
                  onClick={() => void runAction({ action: "batch_except_profile_updates" })}
                  type="button"
                >
                  Approve everything except profile updates
                </button>
                <button
                  className="rounded-xl border border-stone-300 px-4 py-3 text-sm font-medium"
                  disabled={Boolean(activeActionKey)}
                  onClick={() =>
                    void runAction({
                      action: "assign_owner_and_approve",
                      assignOwnerUserId: proposal.availableOwners[0]?.id ?? null
                    })
                  }
                  type="button"
                >
                  Assign owner for all items in bundle, then approve
                </button>
                <button
                  className="rounded-xl border border-orange-600 px-4 py-3 text-sm font-medium text-orange-800"
                  disabled={Boolean(activeActionKey)}
                  onClick={() =>
                    void runAction({
                      action: "needs_clarification",
                      clarificationPrompt: "What exact threshold should apply here?",
                      requiredFields: ["threshold", "decision_owner"]
                    })
                  }
                  type="button"
                >
                  Mark needs clarification
                </button>
                <button
                  className="rounded-xl border border-stone-400 px-4 py-3 text-sm font-medium text-stone-700"
                  disabled={Boolean(activeActionKey)}
                  onClick={() => void runAction({ action: "reject_proposal" })}
                  type="button"
                >
                  Reject proposal
                </button>
              </CardContent>
            </Card>

                {proposal.items.map((item) => (
              <Card data-testid={`proposal-item-${item.id}`} key={item.id}>
                <CardHeader>
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div>
                      <CardDescription>
                        {item.targetType} · {item.operation}
                      </CardDescription>
                      <CardTitle className="text-xl">{item.title}</CardTitle>
                    </div>
                    <div className="flex flex-wrap gap-2">
                      <Badge variant="secondary">{item.state.replace(/_/g, " ")}</Badge>
                      <Badge variant={riskVariant(item.riskLevel)}>{item.riskLevel} risk</Badge>
                    </div>
                  </div>
                </CardHeader>
                <CardContent className="space-y-5">
                  <div className="grid gap-4 xl:grid-cols-2">
                    <div className="rounded-2xl border border-stone-200 bg-stone-50/80 p-4">
                      <div className="text-xs uppercase tracking-[0.2em] text-stone-500">
                        Original AI suggestion
                      </div>
                      <pre className="mt-3 overflow-x-auto whitespace-pre-wrap text-sm text-stone-700">
                        {JSON.stringify(item.originalPatch, null, 2)}
                      </pre>
                    </div>
                    <div className="rounded-2xl border border-emerald-200 bg-emerald-50/70 p-4">
                      <div className="text-xs uppercase tracking-[0.2em] text-stone-500">
                        Final reviewed value
                      </div>
                      <pre className="mt-3 overflow-x-auto whitespace-pre-wrap text-sm text-stone-700">
                        {JSON.stringify(item.finalPatch, null, 2)}
                      </pre>
                    </div>
                  </div>

                  <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">
                    {item.editableFields.includes("title") ? (
                      <label className="grid gap-2 text-sm text-stone-700">
                        <span>Task title</span>
                        <input
                          className="rounded-xl border border-stone-300 bg-white/80 px-4 py-3"
                          defaultValue={
                            typeof item.finalPatch.title === "string" ? item.finalPatch.title : item.title
                          }
                          onBlur={(event) =>
                            void runAction({
                              action: "edit_item",
                              itemId: item.id,
                              edit: {
                                proposalId,
                                itemId: item.id,
                                title: event.target.value
                              }
                            })
                          }
                        />
                      </label>
                    ) : null}

                    {item.editableFields.includes("description") ? (
                      <label className="grid gap-2 text-sm text-stone-700">
                        <span>Description</span>
                        <textarea
                          className="min-h-28 rounded-xl border border-stone-300 bg-white/80 px-4 py-3"
                          defaultValue={
                            typeof item.finalPatch.description === "string"
                              ? item.finalPatch.description
                              : item.description ?? ""
                          }
                          onBlur={(event) =>
                            void runAction({
                              action: "edit_item",
                              itemId: item.id,
                              edit: {
                                proposalId,
                                itemId: item.id,
                                description: event.target.value
                              }
                            })
                          }
                        />
                      </label>
                    ) : null}

                    {item.editableFields.includes("ownerUserId") ? (
                      <label className="grid gap-2 text-sm text-stone-700">
                        <span>Owner</span>
                        <select
                          className="rounded-xl border border-stone-300 bg-white/80 px-4 py-3"
                          defaultValue={
                            typeof item.finalPatch.ownerUserId === "string" ? item.finalPatch.ownerUserId : ""
                          }
                          onChange={(event) =>
                            void runAction({
                              action: "edit_item",
                              itemId: item.id,
                              edit: {
                                proposalId,
                                itemId: item.id,
                                ownerUserId: event.target.value || null
                              }
                            })
                          }
                        >
                          <option value="">Unassigned</option>
                          {proposal.availableOwners.map((owner) => (
                            <option key={owner.id} value={owner.id}>
                              {owner.fullName}
                            </option>
                          ))}
                        </select>
                      </label>
                    ) : null}

                    {item.editableFields.includes("dueAt") ? (
                      <label className="grid gap-2 text-sm text-stone-700">
                        <span>Due date</span>
                        <input
                          className="rounded-xl border border-stone-300 bg-white/80 px-4 py-3"
                          defaultValue={
                            typeof item.finalPatch.dueAt === "string"
                              ? String(item.finalPatch.dueAt).slice(0, 10)
                              : ""
                          }
                          onBlur={(event) =>
                            void runAction({
                              action: "edit_item",
                              itemId: item.id,
                              edit: {
                                proposalId,
                                itemId: item.id,
                                dueAt: event.target.value
                                  ? new Date(event.target.value).toISOString()
                                  : null
                              }
                            })
                          }
                          type="date"
                        />
                      </label>
                    ) : null}

                    {item.editableFields.includes("queueId") ? (
                      <label className="grid gap-2 text-sm text-stone-700">
                        <span>Queue</span>
                        <select
                          className="rounded-xl border border-stone-300 bg-white/80 px-4 py-3"
                          defaultValue={
                            typeof item.finalPatch.queueId === "string" ? item.finalPatch.queueId : ""
                          }
                          onChange={(event) =>
                            void runAction({
                              action: "edit_item",
                              itemId: item.id,
                              edit: {
                                proposalId,
                                itemId: item.id,
                                queueId: event.target.value || null
                              }
                            })
                          }
                        >
                          <option value="">Keep current queue</option>
                          {proposal.availableQueues.map((queue) => (
                            <option key={queue.id} value={queue.id}>
                              {queue.name}
                            </option>
                          ))}
                        </select>
                      </label>
                    ) : null}

                    {item.editableFields.includes("wording") ? (
                      <label className="grid gap-2 text-sm text-stone-700 xl:col-span-2">
                        <span>Decision wording</span>
                        <textarea
                          className="min-h-28 rounded-xl border border-stone-300 bg-white/80 px-4 py-3"
                          defaultValue={
                            typeof item.finalPatch.wording === "string" ? item.finalPatch.wording : ""
                          }
                          onBlur={(event) =>
                            void runAction({
                              action: "edit_item",
                              itemId: item.id,
                              edit: {
                                proposalId,
                                itemId: item.id,
                                wording: event.target.value
                              }
                            })
                          }
                        />
                      </label>
                    ) : null}

                    {item.editableFields.includes("displayName") ? (
                      <label className="grid gap-2 text-sm text-stone-700">
                        <span>Profile name</span>
                        <input
                          className="rounded-xl border border-stone-300 bg-white/80 px-4 py-3"
                          defaultValue={
                            typeof item.finalPatch.displayName === "string"
                              ? item.finalPatch.displayName
                              : ""
                          }
                          onBlur={(event) =>
                            void runAction({
                              action: "edit_item",
                              itemId: item.id,
                              edit: {
                                proposalId,
                                itemId: item.id,
                                displayName: event.target.value
                              }
                            })
                          }
                        />
                      </label>
                    ) : null}

                    {item.editableFields.includes("email") ? (
                      <label className="grid gap-2 text-sm text-stone-700">
                        <span>Email</span>
                        <input
                          className="rounded-xl border border-stone-300 bg-white/80 px-4 py-3"
                          defaultValue={typeof item.finalPatch.email === "string" ? item.finalPatch.email : ""}
                          onBlur={(event) =>
                            void runAction({
                              action: "edit_item",
                              itemId: item.id,
                              edit: {
                                proposalId,
                                itemId: item.id,
                                email: event.target.value || null
                              }
                            })
                          }
                          type="email"
                        />
                      </label>
                    ) : null}

                    {item.editableFields.includes("telegramHandle") ? (
                      <label className="grid gap-2 text-sm text-stone-700">
                        <span>Telegram handle</span>
                        <input
                          className="rounded-xl border border-stone-300 bg-white/80 px-4 py-3"
                          defaultValue={
                            typeof item.finalPatch.telegramHandle === "string"
                              ? item.finalPatch.telegramHandle
                              : ""
                          }
                          onBlur={(event) =>
                            void runAction({
                              action: "edit_item",
                              itemId: item.id,
                              edit: {
                                proposalId,
                                itemId: item.id,
                                telegramHandle: event.target.value || null
                              }
                            })
                          }
                        />
                      </label>
                    ) : null}

                    {item.editableFields.includes("phone") ? (
                      <label className="grid gap-2 text-sm text-stone-700">
                        <span>Phone</span>
                        <input
                          className="rounded-xl border border-stone-300 bg-white/80 px-4 py-3"
                          defaultValue={typeof item.finalPatch.phone === "string" ? item.finalPatch.phone : ""}
                          onBlur={(event) =>
                            void runAction({
                              action: "edit_item",
                              itemId: item.id,
                              edit: {
                                proposalId,
                                itemId: item.id,
                                phone: event.target.value || null
                              }
                            })
                          }
                        />
                      </label>
                    ) : null}

                    {item.editableFields.includes("notes") ? (
                      <label className="grid gap-2 text-sm text-stone-700 xl:col-span-2">
                        <span>Notes</span>
                        <textarea
                          className="min-h-28 rounded-xl border border-stone-300 bg-white/80 px-4 py-3"
                          defaultValue={typeof item.finalPatch.notes === "string" ? item.finalPatch.notes : ""}
                          onBlur={(event) =>
                            void runAction({
                              action: "edit_item",
                              itemId: item.id,
                              edit: {
                                proposalId,
                                itemId: item.id,
                                notes: event.target.value || null
                              }
                            })
                          }
                        />
                      </label>
                    ) : null}

                    {item.editableFields.includes("subject") ? (
                      <label className="grid gap-2 text-sm text-stone-700">
                        <span>Draft reply subject</span>
                        <input
                          className="rounded-xl border border-stone-300 bg-white/80 px-4 py-3"
                          defaultValue={typeof item.finalPatch.subject === "string" ? item.finalPatch.subject : ""}
                          onBlur={(event) =>
                            void runAction({
                              action: "edit_item",
                              itemId: item.id,
                              edit: {
                                proposalId,
                                itemId: item.id,
                                subject: event.target.value || null
                              }
                            })
                          }
                        />
                      </label>
                    ) : null}

                    {item.editableFields.includes("bodyText") ? (
                      <label className="grid gap-2 text-sm text-stone-700 xl:col-span-2">
                        <span>Draft reply text</span>
                        <textarea
                          className="min-h-28 rounded-xl border border-stone-300 bg-white/80 px-4 py-3"
                          defaultValue={
                            typeof item.finalPatch.bodyText === "string" ? item.finalPatch.bodyText : ""
                          }
                          onBlur={(event) =>
                            void runAction({
                              action: "edit_item",
                              itemId: item.id,
                              edit: {
                                proposalId,
                                itemId: item.id,
                                bodyText: event.target.value
                              }
                            })
                          }
                        />
                      </label>
                    ) : null}
                  </div>

                  <div className="flex flex-wrap gap-3">
                    <button
                      className="rounded-xl bg-emerald-800 px-4 py-3 text-sm font-medium text-white"
                      data-testid={`approve-item-${item.id}`}
                      disabled={Boolean(activeActionKey) || item.state !== "pending_review"}
                      onClick={() => void runAction({ action: "approve_item", itemId: item.id })}
                      type="button"
                    >
                      Approve item
                    </button>
                    <button
                      className="rounded-xl border border-stone-300 px-4 py-3 text-sm font-medium"
                      disabled={Boolean(activeActionKey) || item.state !== "pending_review"}
                      onClick={() => void runAction({ action: "reject_item", itemId: item.id })}
                      type="button"
                    >
                      Reject item
                    </button>
                    <button
                      className="rounded-xl border border-orange-600 px-4 py-3 text-sm font-medium text-orange-800"
                      disabled={Boolean(activeActionKey) || item.state !== "pending_review"}
                      onClick={() =>
                        void runAction({
                          action: "needs_clarification",
                          itemId: item.id,
                          clarificationPrompt: `Need one more detail for ${item.title}.`,
                          requiredFields: item.editableFields.slice(0, 2)
                        })
                      }
                      type="button"
                    >
                      Mark needs clarification
                    </button>
                  </div>
                </CardContent>
              </Card>
            ))}
          </div>

          <div className="space-y-6">
            <Card>
              <CardHeader>
                <CardDescription>Proposal summary</CardDescription>
                <CardTitle>Review context</CardTitle>
              </CardHeader>
              <CardContent className="space-y-3 text-sm text-stone-700">
                <div className="flex flex-wrap gap-2">
                  <Badge variant="secondary">{proposal.status.replace(/_/g, " ")}</Badge>
                  <Badge variant={riskVariant(proposal.riskLevel)}>{proposal.riskLevel} risk</Badge>
                </div>
                <div>Suggested owner: {proposal.suggestedOwner ?? "Unassigned"}</div>
                <div>Created: {new Date(proposal.createdAt).toLocaleString()}</div>
                <div>Thread: {proposal.threadKey ?? "Standalone"}</div>
                <div className="rounded-2xl border border-stone-200 bg-white/70 p-4">
                  {proposal.rationale ?? "No rationale captured."}
                </div>
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardDescription>Evidence</CardDescription>
                <CardTitle>Receipts panel</CardTitle>
              </CardHeader>
              <CardContent className="space-y-3 text-sm text-stone-700">
                {proposal.items.flatMap((item) =>
                  item.receipts.map((receipt) => (
                    <div
                      className="rounded-2xl border border-stone-200 bg-white/70 p-4"
                      key={receipt.id}
                    >
                      <div className="font-medium">{item.title}</div>
                      <div className="mt-2">{receipt.sourceExcerpt ?? "No excerpt captured."}</div>
                      <div className="mt-3 text-xs text-stone-500">
                        {JSON.stringify(receipt.sourceIdentifiersJson)}
                      </div>
                      {receipt.artifactLink ? (
                        <div className="mt-2 text-xs text-emerald-800">{receipt.artifactLink}</div>
                      ) : null}
                    </div>
                  ))
                )}
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardDescription>Draft reply</CardDescription>
                <CardTitle>Copy-only preview</CardTitle>
              </CardHeader>
              <CardContent className="space-y-3 text-sm text-stone-700">
                <div className="rounded-2xl border border-amber-300 bg-amber-50 px-4 py-3 text-sm text-amber-900">
                  <strong>No automatic sending in v1.</strong> Draft replies remain copy-only until
                  a human approves and sends them outside this system.
                </div>
                {proposal.draftReply ? (
                  <>
                    <div className="font-medium">{proposal.draftReply.subject ?? "No subject"}</div>
                    <div className="whitespace-pre-wrap rounded-2xl border border-stone-200 bg-white/70 p-4">
                      {proposal.draftReply.bodyText}
                    </div>
                  </>
                ) : (
                  <div className="rounded-2xl border border-dashed border-stone-300 p-4">
                    No draft reply suggestion is attached to this proposal.
                  </div>
                )}
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardDescription>Clarification flow</CardDescription>
                <CardTitle>Ready checklist before go-live</CardTitle>
              </CardHeader>
              <CardContent className="space-y-3 text-sm text-stone-700">
                <div className="rounded-2xl border border-stone-200 bg-white/70 p-4">
                  Prompt: {proposal.clarificationPrompt ?? "No clarification needed."}
                </div>
                <div className="rounded-2xl border border-stone-200 bg-white/70 p-4">
                  Required fields:{" "}
                  {proposal.requiredFields.length > 0
                    ? proposal.requiredFields.join(", ")
                    : "None"}
                </div>
              </CardContent>
            </Card>
          </div>
        </div>
      </section>
    </main>
  );
}
