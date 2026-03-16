import { describe, expect, it } from "vitest";
import { vaultSearchResponseSchema, vaultTaskViewSchema } from "../src/vault-views";

describe("vault view schemas", () => {
  it("parses a task view with receipt chain transparency", () => {
    const task = vaultTaskViewSchema.parse({
      id: "task_1",
      title: "Send onboarding export steps",
      description: "Follow up with source-backed export instructions.",
      status: "open",
      priority: "high",
      queueKey: "Support",
      queueName: "Support Queue",
      ownerName: "Demo Admin",
      ownerEmail: "admin@example.com",
      dueAt: "2026-03-17T12:00:00.000Z",
      sourceKind: "email",
      sourceLabel: "Vault Inbox",
      projectName: "Ops Inbox",
      interactionId: "interaction_1",
      interactionSubject: "Need support with onboarding exports",
      proposalItemId: "proposal_item_1",
      receiptChain: [
        {
          receiptId: "receipt_1",
          sourceExcerpt: "Need help exporting the onboarding checklist for our new hires.",
          artifactLink: "demo/interaction_1/message-1.eml",
          sourceIdentifiersJson: {
            messageId: "message-1"
          }
        }
      ]
    });

    expect(task.receiptChain[0]?.receiptId).toBe("receipt_1");
  });

  it("parses mixed search results across Vault entities", () => {
    const results = vaultSearchResponseSchema.parse({
      query: "Jordan",
      results: [
        {
          kind: "profile",
          id: "profile_1",
          title: "Jordan Rivera",
          subtitle: "jordan@client.example",
          snippet: "Renewals contact update requested by customer.",
          href: "/profiles/profile_1?tenant=quicklaunch-demo",
          queueName: null,
          restricted: false
        },
        {
          kind: "task",
          id: "task_2",
          title: "Prepare rollout packaging walkthrough",
          subtitle: "in_progress",
          snippet: "Recommend an owner and send the approved next-step summary.",
          href: "/tasks?tenant=quicklaunch-demo&task=task_2",
          queueName: "Sales Queue",
          restricted: false
        }
      ]
    });

    expect(results.results).toHaveLength(2);
  });
});
