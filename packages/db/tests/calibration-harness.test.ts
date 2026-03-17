import { describe, expect, it } from "vitest";
import emailGoldenThreads from "../../../fixtures/golden-threads/email.json";
import { goldenThreadFixtureSetSchema } from "@operator-inbox/shared";
import { compareGoldenThreadReplay } from "../src/services/calibration-harness-service";
import { createMockProposalProvider } from "../src/services/proposal-engine/mock-provider";

describe("golden thread calibration harness", () => {
  it("compares a replay result against expected output", async () => {
    const fixtureSet = goldenThreadFixtureSetSchema.parse(emailGoldenThreads);
    const fixture = fixtureSet.cases[0]!;
    const provider = createMockProposalProvider();
    const output = await provider.generateProposal(fixture.providerInput);
    const comparison = compareGoldenThreadReplay(fixture, output, provider.key, provider.modelKey);

    expect(comparison.actual.queueRouting).toBe("Support");
    expect(comparison.actual.ownerInference).toBe("support_steward");
    expect(comparison.comparison.taskGeneration.passed).toBe(true);
  });
});
