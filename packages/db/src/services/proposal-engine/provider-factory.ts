import { getServerRuntimeConfig } from "@operator-inbox/config";
import type { ProviderGateway } from "./provider-gateway";
import { createMockProposalProvider } from "./mock-provider";
import { createOpenAIProviderGateway } from "./openai-provider";

export function createDefaultProposalProviderGateway(): ProviderGateway {
  const runtime = getServerRuntimeConfig();
  const apiKey = process.env.OPENAI_API_KEY;
  const baseUrl = process.env.OPENAI_BASE_URL ?? "https://api.openai.com/v1";
  const model = process.env.OPENAI_MODEL ?? "gpt-4.1-mini";

  if (!apiKey || runtime.demoMode) {
    return createMockProposalProvider();
  }

  return createOpenAIProviderGateway({
    apiKey,
    baseUrl,
    model
  });
}
