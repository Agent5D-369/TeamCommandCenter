import type { PrismaClient } from "@prisma/client";
import {
  goldenThreadFixtureSetSchema,
  goldenThreadReplayResultSchema,
  type GoldenThreadFixture,
  type GoldenThreadReplayResult,
  type ProposalProviderOutput,
  type QueueName
} from "@operator-inbox/shared";
import emailGoldenThreads from "../../../../fixtures/golden-threads/email.json";
import telegramGoldenThreads from "../../../../fixtures/golden-threads/telegram.json";
import {
  createProposalProviderGatewayByKey,
  listProposalProviderDescriptors
} from "./proposal-engine/provider-factory";

const goldenThreadFixtureSets = [
  goldenThreadFixtureSetSchema.parse(emailGoldenThreads),
  goldenThreadFixtureSetSchema.parse(telegramGoldenThreads)
];

function average(values: number[]) {
  if (values.length === 0) {
    return 0;
  }

  return values.reduce((total, value) => total + value, 0) / values.length;
}

function toQueueName(value: unknown): QueueName | null {
  if (value === "Support" || value === "Sales" || value === "Ops" || value === "Leadership") {
    return value;
  }

  return null;
}

function extractPatchValue(output: ProposalProviderOutput, key: string) {
  for (const item of output.proposalPatchSet) {
    const value = item.patch[key];

    if (typeof value === "string" && value.length > 0) {
      return value;
    }
  }

  return null;
}

function computeReceiptQuality(output: ProposalProviderOutput) {
  const receipts = output.proposalPatchSet.flatMap((item) => item.receipts);

  if (receipts.length === 0) {
    return 0;
  }

  return average(
    receipts.map((receipt) => {
      let score = 0;

      if (receipt.sourceExcerpt) {
        score += 0.25;
      }

      if (Object.keys(receipt.sourceIdentifiersJson).length > 0) {
        score += 0.2;
      }

      if (receipt.artifactLink || receipt.artifactId) {
        score += 0.2;
      }

      if (Object.keys(receipt.threadMetadataJson).length > 0) {
        score += 0.175;
      }

      if (Object.keys(receipt.messageMetadataJson).length > 0) {
        score += 0.175;
      }

      return score;
    })
  );
}

function compareMetric(expected: unknown, actual: unknown, passed: boolean, notes?: string | null) {
  return {
    expected,
    actual,
    passed,
    notes: notes ?? null
  };
}

export function compareGoldenThreadReplay(
  fixture: GoldenThreadFixture,
  output: ProposalProviderOutput,
  providerKey: string,
  modelKey: string
): GoldenThreadReplayResult {
  const categories = output.proposalPatchSet.map((item) => item.category);
  const actualQueue =
    toQueueName(extractPatchValue(output, "queueKey")) ??
    toQueueName(fixture.providerInput.interaction.metadataJson.routeQueueKey) ??
    fixture.providerInput.knowledgeContext.routingHints[0]?.defaultQueue ??
    null;
  const actualTaskGeneration = output.proposalPatchSet.some((item) => item.targetType === "task");
  const actualDecisionGeneration = output.proposalPatchSet.some((item) => item.targetType === "decision");
  const actualOwnerInference = extractPatchValue(output, "ownerHint");
  const actualDueDateInference = extractPatchValue(output, "dueAt");
  const actualReceiptQuality = computeReceiptQuality(output);
  const actualReceiptCount = output.proposalPatchSet.reduce(
    (total, item) => total + item.receipts.length,
    0
  );
  const riskPassed =
    output.riskScore >= fixture.expected.riskScoreRange.min &&
    output.riskScore <= fixture.expected.riskScoreRange.max;
  const categoriesPassed = fixture.expected.expectedCategories.every((category) =>
    categories.includes(category)
  );
  const comparison = {
    queueRouting: compareMetric(
      fixture.expected.queueRouting,
      actualQueue,
      fixture.expected.queueRouting === actualQueue
    ),
    taskGeneration: compareMetric(
      fixture.expected.taskGeneration,
      actualTaskGeneration,
      fixture.expected.taskGeneration === actualTaskGeneration
    ),
    decisionGeneration: compareMetric(
      fixture.expected.decisionGeneration,
      actualDecisionGeneration,
      fixture.expected.decisionGeneration === actualDecisionGeneration
    ),
    ownerInference: compareMetric(
      fixture.expected.ownerInference ?? null,
      actualOwnerInference,
      (fixture.expected.ownerInference ?? null) === actualOwnerInference
    ),
    dueDateInference: compareMetric(
      fixture.expected.dueDateInference ?? null,
      actualDueDateInference,
      (fixture.expected.dueDateInference ?? null) === actualDueDateInference
    ),
    receiptsQuality: compareMetric(
      {
        minimumReceiptQuality: fixture.expected.minimumReceiptQuality,
        minimumReceiptCount: fixture.expected.minimumReceiptCount
      },
      {
        receiptQuality: actualReceiptQuality,
        receiptCount: actualReceiptCount
      },
      actualReceiptQuality >= fixture.expected.minimumReceiptQuality &&
        actualReceiptCount >= fixture.expected.minimumReceiptCount,
      categoriesPassed ? null : `Expected categories ${fixture.expected.expectedCategories.join(", ")}.`
    ),
    riskScore: compareMetric(
      fixture.expected.riskScoreRange,
      output.riskScore,
      riskPassed
    )
  };

  return goldenThreadReplayResultSchema.parse({
    caseId: fixture.caseId,
    fixtureSet: fixture.fixtureSet,
    channel: fixture.channel,
    providerKey,
    modelKey,
    title: fixture.title,
    description: fixture.description,
    threadLabel: fixture.threadLabel,
    summary: output.summary,
    categories,
    overallPassed: Object.values(comparison).every((metric) => metric.passed) && categoriesPassed,
    actual: {
      queueRouting: actualQueue,
      taskGeneration: actualTaskGeneration,
      decisionGeneration: actualDecisionGeneration,
      ownerInference: actualOwnerInference,
      dueDateInference: actualDueDateInference,
      receiptQuality: actualReceiptQuality,
      receiptCount: actualReceiptCount,
      riskScore: output.riskScore
    },
    comparison
  });
}

export function getGoldenThreadFixtureSets() {
  return goldenThreadFixtureSets;
}

export function createCalibrationHarnessService(prisma: PrismaClient) {
  return {
    async getHarnessView(
      tenantSlug: string,
      providerKey = "mock-openai-compatible",
      fixtureSet?: string
    ) {
      const tenant = await prisma.tenant.findUnique({
        where: {
          slug: tenantSlug
        }
      });

      if (!tenant) {
        throw new Error(`Tenant ${tenantSlug} was not found.`);
      }

      const harnessSetting = await prisma.systemSetting.findFirst({
        where: {
          tenantId: tenant.id,
          scope: "tenant",
          key: "golden_thread_harness",
          deletedAt: null
        }
      });

      const configuredFixtureSets = Array.isArray((harnessSetting?.valueJson as Record<string, unknown> | null)?.enabledFixtureSets)
        ? ((harnessSetting?.valueJson as Record<string, unknown>).enabledFixtureSets as string[])
        : goldenThreadFixtureSets.map((set) => set.fixtureSet);
      const selectedSets = goldenThreadFixtureSets.filter(
        (set) => configuredFixtureSets.includes(set.fixtureSet) && (!fixtureSet || set.fixtureSet === fixtureSet)
      );
      const provider = createProposalProviderGatewayByKey(providerKey);
      const results: GoldenThreadReplayResult[] = [];

      for (const set of selectedSets) {
        for (const fixture of set.cases) {
          const output = await provider.generateProposal(fixture.providerInput);
          results.push(compareGoldenThreadReplay(fixture, output, provider.key, provider.modelKey));
        }
      }

      return {
        tenantId: tenant.id,
        tenantSlug: tenant.slug,
        tenantName: tenant.name,
        providerDescriptors: listProposalProviderDescriptors(),
        fixtureSets: goldenThreadFixtureSets.map((set) => ({
          fixtureSet: set.fixtureSet,
          title: set.title,
          caseCount: set.cases.length,
          enabled: configuredFixtureSets.includes(set.fixtureSet)
        })),
        selectedProviderKey: provider.key,
        selectedFixtureSet: fixtureSet ?? null,
        results
      };
    }
  };
}
