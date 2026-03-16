import type { ProviderBakeoffCase, ProposalProviderOutput } from "@operator-inbox/shared";
import { providerBakeoffCaseSchema } from "@operator-inbox/shared";
import type { ProviderGateway } from "./provider-gateway";

export async function runProviderBakeoff(
  provider: ProviderGateway,
  cases: ProviderBakeoffCase[]
): Promise<
  Array<{
    caseId: string;
    providerKey: string;
    categories: string[];
    riskScore: number;
    output: ProposalProviderOutput;
  }>
> {
  const results = [];

  for (const testCase of cases.map((value) => providerBakeoffCaseSchema.parse(value))) {
    const output = await provider.generateProposal(testCase.input);
    results.push({
      caseId: testCase.caseId,
      providerKey: provider.key,
      categories: output.proposalPatchSet.map((item) => item.category),
      riskScore: output.riskScore,
      output
    });
  }

  return results;
}
