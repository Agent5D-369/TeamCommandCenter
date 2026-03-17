import { z } from "zod";
import { providerInputSchema, proposalCategorySchema } from "./proposal-engine";
import { queueKeySchema, sourceKindSchema } from "./domain";

export const goldenThreadExpectationSchema = z.object({
  queueRouting: queueKeySchema,
  taskGeneration: z.boolean(),
  decisionGeneration: z.boolean(),
  ownerInference: z.string().nullish(),
  dueDateInference: z.string().datetime().nullish(),
  minimumReceiptQuality: z.number().min(0).max(1).default(0.6),
  minimumReceiptCount: z.number().int().nonnegative().default(1),
  riskScoreRange: z.object({
    min: z.number().min(0).max(1),
    max: z.number().min(0).max(1)
  }),
  expectedCategories: z.array(proposalCategorySchema).default([])
});

export const goldenThreadFixtureSchema = z.object({
  caseId: z.string(),
  fixtureSet: z.string(),
  channel: sourceKindSchema,
  title: z.string(),
  description: z.string(),
  threadLabel: z.string(),
  providerInput: providerInputSchema,
  expected: goldenThreadExpectationSchema
});

export const goldenThreadMetricComparisonSchema = z.object({
  expected: z.unknown(),
  actual: z.unknown(),
  passed: z.boolean(),
  notes: z.string().nullish()
});

export const goldenThreadComparisonSchema = z.object({
  queueRouting: goldenThreadMetricComparisonSchema,
  taskGeneration: goldenThreadMetricComparisonSchema,
  decisionGeneration: goldenThreadMetricComparisonSchema,
  ownerInference: goldenThreadMetricComparisonSchema,
  dueDateInference: goldenThreadMetricComparisonSchema,
  receiptsQuality: goldenThreadMetricComparisonSchema,
  riskScore: goldenThreadMetricComparisonSchema
});

export const goldenThreadReplayResultSchema = z.object({
  caseId: z.string(),
  fixtureSet: z.string(),
  channel: sourceKindSchema,
  providerKey: z.string(),
  modelKey: z.string(),
  title: z.string(),
  description: z.string(),
  threadLabel: z.string(),
  summary: z.string(),
  categories: z.array(proposalCategorySchema),
  overallPassed: z.boolean(),
  actual: z.object({
    queueRouting: queueKeySchema.nullish(),
    taskGeneration: z.boolean(),
    decisionGeneration: z.boolean(),
    ownerInference: z.string().nullish(),
    dueDateInference: z.string().datetime().nullish(),
    receiptQuality: z.number().min(0).max(1),
    receiptCount: z.number().int().nonnegative(),
    riskScore: z.number().min(0).max(1)
  }),
  comparison: goldenThreadComparisonSchema
});

export const goldenThreadFixtureSetSchema = z.object({
  fixtureSet: z.string(),
  title: z.string(),
  cases: z.array(goldenThreadFixtureSchema)
});

export type GoldenThreadExpectation = z.infer<typeof goldenThreadExpectationSchema>;
export type GoldenThreadFixture = z.infer<typeof goldenThreadFixtureSchema>;
export type GoldenThreadMetricComparison = z.infer<typeof goldenThreadMetricComparisonSchema>;
export type GoldenThreadComparison = z.infer<typeof goldenThreadComparisonSchema>;
export type GoldenThreadReplayResult = z.infer<typeof goldenThreadReplayResultSchema>;
export type GoldenThreadFixtureSet = z.infer<typeof goldenThreadFixtureSetSchema>;
