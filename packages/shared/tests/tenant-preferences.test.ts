import { describe, expect, it } from "vitest";
import {
  createDefaultKnowledgeBase,
  createDefaultTenantPreferences,
  knowledgeBaseStateSchema,
  tenantPreferencesSchema
} from "../src/tenant-preferences";

describe("tenant preferences", () => {
  it("builds default preferences for proposal context", () => {
    const preferences = tenantPreferencesSchema.parse(
      createDefaultTenantPreferences("QuickLaunch Demo Tenant")
    );

    expect(preferences.teamName).toBe("QuickLaunch Demo Tenant");
    expect(preferences.draftTonePreferences).toContain("source-backed");
  });

  it("builds default KB entries with active references", () => {
    const kb = knowledgeBaseStateSchema.parse(createDefaultKnowledgeBase("QuickLaunch Demo Tenant"));

    expect(kb.entries.length).toBeGreaterThan(0);
    expect(kb.entries[0]?.status).toBe("active");
  });
});
