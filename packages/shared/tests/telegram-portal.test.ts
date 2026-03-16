import { describe, expect, it } from "vitest";
import telegramModesFixture from "../../../fixtures/telegram/telegram-modes.json";
import {
  computeTelegramIdempotencyKey,
  computeTelegramThreadKey,
  detectTelegramIntent,
  isTelegramMessageAmbiguous,
  shouldActivateMentionOnlyMode
} from "../src";

describe("telegram portal helpers", () => {
  it("detects commands and plain-language capture correctly", () => {
    const dm = telegramModesFixture.events[0];
    const mentionCommand = telegramModesFixture.events[3];

    expect(detectTelegramIntent(dm)).toBe("plain_capture");
    expect(detectTelegramIntent(mentionCommand)).toBe("task_command");
  });

  it("activates mention-only mode only for mentions, replies, or commands", () => {
    expect(shouldActivateMentionOnlyMode(telegramModesFixture.events[3])).toBe(true);
    expect(shouldActivateMentionOnlyMode(telegramModesFixture.events[4])).toBe(false);
  });

  it("computes deterministic thread keys and idempotency keys", () => {
    const fullCapture = telegramModesFixture.events[2];
    const clarification = telegramModesFixture.events[5];

    expect(computeTelegramThreadKey(fullCapture)).toBe("chat:-100200:thread:ops-thread-42");
    expect(computeTelegramThreadKey(clarification)).toBe("chat:-100300:message:303");
    expect(computeTelegramIdempotencyKey(clarification)).toBe(
      computeTelegramIdempotencyKey(telegramModesFixture.events[5])
    );
  });

  it("flags under-specified commands as needing clarification", () => {
    expect(isTelegramMessageAmbiguous(telegramModesFixture.events[5])).toBe(true);
    expect(isTelegramMessageAmbiguous(telegramModesFixture.events[2])).toBe(false);
  });
});
