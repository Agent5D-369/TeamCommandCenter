import { describe, expect, it } from "vitest";
import proposalBakeoffFixture from "../../../fixtures/providers/proposal-bakeoff.json";
import { runProviderBakeoff } from "../src/services/proposal-engine/bakeoff-harness";
import { createMockProposalProvider } from "../src/services/proposal-engine/mock-provider";

describe("proposal engine provider integration", () => {
  it("generates structured proposal output from the mock provider", async () => {
    const provider = createMockProposalProvider();
    const result = await provider.generateProposal(proposalBakeoffFixture[0]!.input);

    expect(result.summary.length).toBeGreaterThan(10);
    expect(result.proposalPatchSet[0]?.receipts.length).toBeGreaterThan(0);
    expect(result.riskScore).toBeGreaterThanOrEqual(0);
  });

  it("supports a bake-off harness structure for provider comparison", async () => {
    const provider = createMockProposalProvider();
    const results = await runProviderBakeoff(provider, proposalBakeoffFixture);

    expect(results[0]?.providerKey).toBe("mock-openai-compatible");
    expect(results[0]?.categories).toContain("task_suggestion");
  });
});
