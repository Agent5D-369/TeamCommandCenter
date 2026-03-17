import { describe, expect, it } from "vitest";
import {
  channelAdapterDescriptorSchema,
  channelNormalizationResultSchema
} from "../src/channel-adapters";

describe("channel adapter contracts", () => {
  it("accepts an implemented Vault Inbox adapter descriptor", () => {
    expect(
      channelAdapterDescriptorSchema.parse({
        key: "vault_inbox",
        surface: "email",
        supportStatus: "implemented",
        displayName: "Vault Inbox",
        description: "Dedicated forwarding or CC/BCC intake route."
      }).key
    ).toBe("vault_inbox");
  });

  it("accepts a mocked future portal normalization result", () => {
    expect(
      channelNormalizationResultSchema.parse({
        channelKey: "slack",
        surface: "slack",
        supportStatus: "mocked",
        records: [],
        notes: ["Slack remains unimplemented in v1."]
      }).channelKey
    ).toBe("slack");
  });
});
