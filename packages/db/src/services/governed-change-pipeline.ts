export const governedChangePipelineSteps = [
  "capture inbound portal payload",
  "normalize payload into interaction",
  "store artifacts and source identifiers",
  "start idempotent processing run",
  "generate proposal patch set",
  "attach receipts to each proposal item",
  "send proposal to approval inbox",
  "record human decision",
  "apply approved writes to vault records",
  "append event log entries"
] as const;

export function describeGovernedChangePipeline() {
  return governedChangePipelineSteps.map((step, index) => ({
    order: index + 1,
    step
  }));
}
