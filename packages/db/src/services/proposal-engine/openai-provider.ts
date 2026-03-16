import { providerOutputSchema, type ProposalProviderInput, type ProposalProviderOutput } from "@operator-inbox/shared";
import type { ProviderGateway } from "./provider-gateway";

type OpenAIProviderOptions = {
  apiKey: string;
  baseUrl: string;
  model: string;
};

export function createOpenAIProviderGateway(options: OpenAIProviderOptions): ProviderGateway {
  return {
    key: "openai",
    modelKey: options.model,
    async generateProposal(input: ProposalProviderInput): Promise<ProposalProviderOutput> {
      const response = await fetch(`${options.baseUrl.replace(/\/$/, "")}/chat/completions`, {
        method: "POST",
        headers: {
          "content-type": "application/json",
          authorization: `Bearer ${options.apiKey}`
        },
        body: JSON.stringify({
          model: options.model,
          temperature: 0.1,
          response_format: {
            type: "json_object"
          },
          messages: [
            {
              role: "system",
              content:
                "You generate governed proposal patch sets only. Never write final tasks, decisions, or profile changes directly."
            },
            {
              role: "user",
              content: JSON.stringify(input)
            }
          ]
        })
      });

      if (!response.ok) {
        throw new Error(`OpenAI provider failed with status ${response.status}.`);
      }

      const payload = (await response.json()) as {
        choices?: Array<{
          message?: {
            content?: string | null;
          };
        }>;
      };
      const content = payload.choices?.[0]?.message?.content;

      if (!content) {
        throw new Error("OpenAI provider returned no structured content.");
      }

      return providerOutputSchema.parse(JSON.parse(content));
    }
  };
}
