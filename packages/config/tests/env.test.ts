import { describe, expect, it } from "vitest";
import { getServerRuntimeConfig } from "../src/index";

describe("server runtime config", () => {
  it("parses demo mode defaults", () => {
    const runtime = getServerRuntimeConfig({
      DATABASE_URL: "postgresql://postgres:postgres@localhost:5432/operator_inbox",
      REDIS_URL: "redis://localhost:6379"
    });

    expect(runtime.appEnv).toBe("local");
    expect(runtime.releaseChannel).toBe("alpha");
  });
});
