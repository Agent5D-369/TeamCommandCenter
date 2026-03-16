import { describe, expect, it } from "vitest";
import { getPublicRuntimeConfig } from "@operator-inbox/config";

describe("public runtime config", () => {
  it("exposes product framing", () => {
    const runtime = getPublicRuntimeConfig();

    expect(runtime.appName).toBe("QuickLaunch Team Command Center");
    expect(runtime.phaseLabel).toBe("Email-First Core");
  });
});
