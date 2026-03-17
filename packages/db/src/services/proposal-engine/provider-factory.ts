import { getServerRuntimeConfig } from "@operator-inbox/config";
import type { ProviderGateway } from "./provider-gateway";
import { createMockProposalProvider } from "./mock-provider";
import { createOpenAIProviderGateway } from "./openai-provider";

export type ProposalProviderDescriptor = {
  key: string;
  label: string;
  available: boolean;
  reason: string | null;
};

function createOpenAIProviderOrThrow() {
  const runtime = getServerRuntimeConfig();
  const apiKey = process.env.OPENAI_API_KEY;
  const baseUrl = process.env.OPENAI_BASE_URL ?? "https://api.openai.com/v1";
  const model = process.env.OPENAI_MODEL ?? "gpt-4.1-mini";

  if (!apiKey) {
    throw new Error("OPENAI_API_KEY is not configured.");
  }

  if (runtime.demoMode) {
    throw new Error("OpenAI provider is disabled while demo mode is enabled.");
  }

  return createOpenAIProviderGateway({
    apiKey,
    baseUrl,
    model
  });
}

export function listProposalProviderDescriptors(): ProposalProviderDescriptor[] {
  const runtime = getServerRuntimeConfig();
  const hasApiKey = Boolean(process.env.OPENAI_API_KEY);

  return [
    {
      key: "mock-openai-compatible",
      label: "Mock governed provider",
      available: true,
      reason: null
    },
    {
      key: "openai",
      label: "OpenAI API provider",
      available: hasApiKey && !runtime.demoMode,
      reason: hasApiKey
        ? runtime.demoMode
          ? "Disabled while demo mode is enabled."
          : null
        : "OPENAI_API_KEY is not configured."
    }
  ];
}

export function createProposalProviderGatewayByKey(providerKey: string): ProviderGateway {
  if (providerKey === "mock-openai-compatible") {
    return createMockProposalProvider();
  }

  if (providerKey === "openai") {
    return createOpenAIProviderOrThrow();
  }

  throw new Error(`Unknown provider key: ${providerKey}`);
}

export function createDefaultProposalProviderGateway(): ProviderGateway {
  try {
    return createOpenAIProviderOrThrow();
  } catch {
    return createMockProposalProvider();
  }
}
