import { describe, expect, it } from "vitest";
import { createChannelAdapterRegistry } from "../src/services/channel-adapters/channel-adapter-registry";

describe("channel adapter registry", () => {
  it("lists current implemented and mocked portal seams", () => {
    const registry = createChannelAdapterRegistry();
    const descriptors = registry.listDescriptors();

    expect(descriptors.some((descriptor) => descriptor.key === "vault_inbox")).toBe(true);
    expect(descriptors.some((descriptor) => descriptor.key === "telegram")).toBe(true);
    expect(descriptors.some((descriptor) => descriptor.key === "openclaw")).toBe(true);
  });
});
