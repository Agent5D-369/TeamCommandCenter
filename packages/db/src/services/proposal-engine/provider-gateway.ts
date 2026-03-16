import type { ProposalProviderInput, ProposalProviderOutput } from "@operator-inbox/shared";

export interface ProviderGateway {
  key: string;
  modelKey: string;
  generateProposal(input: ProposalProviderInput): Promise<ProposalProviderOutput>;
}
