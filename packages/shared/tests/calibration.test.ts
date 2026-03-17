import { describe, expect, it } from "vitest";
import emailGoldenThreads from "../../../fixtures/golden-threads/email.json";
import telegramGoldenThreads from "../../../fixtures/golden-threads/telegram.json";
import { goldenThreadFixtureSetSchema } from "../src";

describe("golden thread calibration schemas", () => {
  it("validates the email fixture set", () => {
    const fixtureSet = goldenThreadFixtureSetSchema.parse(emailGoldenThreads);

    expect(fixtureSet.fixtureSet).toBe("email-core");
    expect(fixtureSet.cases).toHaveLength(2);
  });

  it("validates the telegram fixture set", () => {
    const fixtureSet = goldenThreadFixtureSetSchema.parse(telegramGoldenThreads);

    expect(fixtureSet.fixtureSet).toBe("telegram-core");
    expect(fixtureSet.cases[0]?.expected.queueRouting).toBe("Ops");
  });
});
