import { createHash } from "node:crypto";
import type { NormalizedTelegramInput } from "./telegram-portal";

function stableHash(parts: Array<string | null | undefined>) {
  return createHash("sha256")
    .update(parts.map((part) => part ?? "").join("|"))
    .digest("hex")
    .slice(0, 24);
}

export function computeTelegramThreadKey(input: NormalizedTelegramInput) {
  if (input.message.threadId) {
    return `chat:${input.chat.id}:thread:${input.message.threadId}`;
  }

  if (input.message.replyToMessageId) {
    return `chat:${input.chat.id}:reply:${input.message.replyToMessageId}`;
  }

  return `chat:${input.chat.id}:message:${input.message.messageId}`;
}

export function computeTelegramInboundEventKey(input: NormalizedTelegramInput) {
  return `telegram:${input.sourceMode}:${input.eventId}`;
}

export function computeTelegramIdempotencyKey(input: NormalizedTelegramInput) {
  return `telegram:${stableHash([
    input.tenantSlug,
    input.chat.id,
    input.message.threadId ?? "",
    input.message.messageId,
    input.sender.telegramUserId,
    input.message.text ?? ""
  ])}`;
}

export function computeTelegramProcessingIdempotencyKey(input: NormalizedTelegramInput) {
  return `telegram-process:${stableHash([input.tenantSlug, input.eventId, input.chat.id])}`;
}
