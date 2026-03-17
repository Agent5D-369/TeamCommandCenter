import { z } from "zod";
import { queueKeySchema } from "./domain";

export const proposalQualityMetricsSchema = z.object({
  proposalCount: z.number().int().nonnegative(),
  approvalRate: z.number().min(0).max(1),
  editRate: z.number().min(0).max(1),
  rejectRate: z.number().min(0).max(1),
  needsClarificationRate: z.number().min(0).max(1),
  averageTimeToApprovalHours: z.number().nonnegative(),
  proposalsPerThread: z.number().nonnegative(),
  acceptedDraftRate: z.number().min(0).max(1)
});

export const providerTelemetryBreakdownSchema = z.object({
  providerKey: z.string(),
  modelKey: z.string().nullish(),
  metrics: proposalQualityMetricsSchema,
  proposalCount: z.number().int().nonnegative()
});

export const queueTelemetryBreakdownSchema = z.object({
  queue: queueKeySchema,
  proposalCount: z.number().int().nonnegative(),
  approvalRate: z.number().min(0).max(1),
  rejectRate: z.number().min(0).max(1),
  needsClarificationRate: z.number().min(0).max(1)
});

export const proposalQualityTelemetrySummarySchema = z.object({
  tenantId: z.string(),
  tenantSlug: z.string(),
  generatedAt: z.string().datetime(),
  dateRange: z.object({
    start: z.string().datetime().nullish(),
    end: z.string().datetime().nullish()
  }),
  overall: proposalQualityMetricsSchema,
  byProvider: z.array(providerTelemetryBreakdownSchema),
  byQueue: z.array(queueTelemetryBreakdownSchema),
  recentSignals: z.array(z.string())
});

export type ProposalQualityMetrics = z.infer<typeof proposalQualityMetricsSchema>;
export type ProviderTelemetryBreakdown = z.infer<typeof providerTelemetryBreakdownSchema>;
export type QueueTelemetryBreakdown = z.infer<typeof queueTelemetryBreakdownSchema>;
export type ProposalQualityTelemetrySummary = z.infer<typeof proposalQualityTelemetrySummarySchema>;
