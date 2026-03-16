import { describe, expect, it } from "vitest";
import telegramModesFixture from "../../../fixtures/telegram/telegram-modes.json";
import { createTelegramChannelAdapter } from "../src/services/telegram-portal/telegram-channel-adapter";

describe("telegram channel adapter", () => {
  it("normalizes a full fixture harness into telegram inputs", async () => {
    const adapter = createTelegramChannelAdapter();
    const events = await adapter.normalize(telegramModesFixture);

    expect(events).toHaveLength(6);
    expect(events[0]?.sourceMode).toBe("telegram_dm");
    expect(events[2]?.message.attachments).toHaveLength(1);
  });
});
