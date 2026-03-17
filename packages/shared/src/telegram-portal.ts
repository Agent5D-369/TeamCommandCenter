import { createHash } from "node:crypto";
import { z } from "zod";

export const telegramSourceModeSchema = z.enum([
  "telegram_dm",
  "telegram_full_capture",
  "telegram_mention_only"
]);

export const telegramChatTypeSchema = z.enum(["private", "group", "supergroup", "channel"]);
export const telegramBotResponseStyleSchema = z.enum([
  "captured",
  "needs_clarification",
  "not_allowed"
]);
export const telegramIntentSchema = z.enum([
  "plain_capture",
  "capture_command",
  "task_command",
  "clarify_command",
  "help_command"
]);
export const linkedTelegramUserStatusSchema = z.enum(["linked", "pending", "blocked"]);

export const linkedTelegramUserSchema = z.object({
  telegramUserId: z.string(),
  username: z.string().nullish(),
  displayName: z.string(),
  linkedUserId: z.string().nullish(),
  status: linkedTelegramUserStatusSchema,
  notes: z.string().nullish()
});

export const telegramSourceMappingConfigSchema = z.object({
  chatId: z.string(),
  threadId: z.string().nullish(),
  botUsername: z.string(),
  capturePlainLanguage: z.boolean().default(true),
  allowedCommands: z
    .array(telegramIntentSchema)
    .default(["capture_command", "task_command", "clarify_command", "help_command"])
});

export const telegramUserSchema = z.object({
  telegramUserId: z.string(),
  username: z.string().nullish(),
  displayName: z.string()
});

export const normalizedTelegramInputSchema = z.object({
  tenantSlug: z.string(),
  eventId: z.string(),
  sourceMode: telegramSourceModeSchema,
  botUsername: z.string(),
  chat: z.object({
    id: z.string(),
    type: telegramChatTypeSchema,
    title: z.string().nullish()
  }),
  message: z.object({
    messageId: z.string(),
    threadId: z.string().nullish(),
    replyToMessageId: z.string().nullish(),
    text: z.string().nullish(),
    sentAt: z.string().datetime(),
    mentionsBot: z.boolean().default(false),
    isReplyToBot: z.boolean().default(false),
    command: z.string().nullish(),
    attachments: z
      .array(
        z.object({
          fileName: z.string().nullish(),
          contentType: z.string().nullish(),
          sizeBytes: z.number().int().nonnegative().nullish(),
          fileId: z.string().nullish()
        })
      )
      .default([])
  }),
  sender: telegramUserSchema,
  metadata: z.record(z.string(), z.unknown()).default({})
});

export const telegramFixtureHarnessSchema = z.object({
  events: z.array(normalizedTelegramInputSchema)
});

export const telegramBotResponseSchema = z.object({
  style: telegramBotResponseStyleSchema,
  text: z.string(),
  officialProposalEligible: z.boolean(),
  shouldCaptureInteraction: z.boolean()
});

export const telegramAdminSourceSchema = z.object({
  sourceId: z.string(),
  displayName: z.string(),
  mode: telegramSourceModeSchema,
  status: z.enum(["active", "paused", "error", "disabled"]),
  queueId: z.string().nullish(),
  queueName: z.string().nullish(),
  chatId: z.string().nullish(),
  threadId: z.string().nullish(),
  botUsername: z.string(),
  allowedUserIds: z.array(z.string()),
  capturePlainLanguage: z.boolean()
});

export const telegramAdminStateSchema = z.object({
  tenantSlug: z.string(),
  sources: z.array(telegramAdminSourceSchema),
  linkedUsers: z.array(linkedTelegramUserSchema)
});

export type LinkedTelegramUser = z.infer<typeof linkedTelegramUserSchema>;
export type TelegramSourceMappingConfig = z.infer<typeof telegramSourceMappingConfigSchema>;
export type NormalizedTelegramInput = z.infer<typeof normalizedTelegramInputSchema>;
export type TelegramFixtureHarness = z.infer<typeof telegramFixtureHarnessSchema>;
export type TelegramBotResponse = z.infer<typeof telegramBotResponseSchema>;
export type TelegramAdminState = z.infer<typeof telegramAdminStateSchema>;

function stableHash(parts: Array<string | null | undefined>) {
  return createHash("sha256")
    .update(parts.map((part) => part ?? "").join("|"))
    .digest("hex")
    .slice(0, 24);
}

function normalizeCommand(command: string | null | undefined) {
  return command?.trim().toLowerCase().replace(/^\/+/, "") ?? "";
}

export function detectTelegramIntent(input: NormalizedTelegramInput) {
  const command = normalizeCommand(input.message.command);

  if (command === "capture") {
    return "capture_command" as const;
  }

  if (command === "task") {
    return "task_command" as const;
  }

  if (command === "clarify") {
    return "clarify_command" as const;
  }

  if (command === "help") {
    return "help_command" as const;
  }

  return "plain_capture" as const;
}

export function shouldActivateMentionOnlyMode(input: NormalizedTelegramInput) {
  return Boolean(
    input.message.mentionsBot || input.message.isReplyToBot || normalizeCommand(input.message.command)
  );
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

export function createTelegramBotResponse(
  style: TelegramBotResponse["style"],
  officialProposalEligible: boolean,
  shouldCaptureInteraction: boolean
): TelegramBotResponse {
  if (style === "captured") {
    return telegramBotResponseSchema.parse({
      style,
      text: "Captured for Approval Inbox review.",
      officialProposalEligible,
      shouldCaptureInteraction
    });
  }

  if (style === "needs_clarification") {
    return telegramBotResponseSchema.parse({
      style,
      text: "Needs clarification before it can be captured reliably.",
      officialProposalEligible,
      shouldCaptureInteraction
    });
  }

  return telegramBotResponseSchema.parse({
    style,
    text: "This Telegram source only accepts linked and allowed users in this mode.",
    officialProposalEligible,
    shouldCaptureInteraction
  });
}

export function isTelegramMessageAmbiguous(input: NormalizedTelegramInput) {
  const text = input.message.text?.trim() ?? "";

  if (!text) {
    return true;
  }

  const intent = detectTelegramIntent(input);

  if ((intent === "task_command" || intent === "capture_command") && text.split(/\s+/).length < 2) {
    return true;
  }

  return false;
}
