import { z } from "zod";
import { normalizedInboundEmailSchema } from "./mail-intake";
import { normalizedTelegramInputSchema } from "./telegram-portal";

export const channelAdapterKeySchema = z.enum([
  "vault_inbox",
  "gmail_oauth_readonly",
  "telegram",
  "meetings_ingest",
  "microsoft_365_inbox",
  "slack",
  "whatsapp",
  "openclaw"
]);

export const channelAdapterSurfaceSchema = z.enum([
  "email",
  "telegram",
  "meetings",
  "microsoft_365",
  "slack",
  "whatsapp",
  "openclaw"
]);

export const channelAdapterSupportStatusSchema = z.enum(["implemented", "mocked", "planned"]);

export const channelAdapterDescriptorSchema = z.object({
  key: channelAdapterKeySchema,
  surface: channelAdapterSurfaceSchema,
  supportStatus: channelAdapterSupportStatusSchema,
  displayName: z.string(),
  description: z.string()
});

export const emailChannelNormalizationSchema = z.object({
  channelKey: z.enum(["vault_inbox", "gmail_oauth_readonly"]),
  surface: z.literal("email"),
  supportStatus: channelAdapterSupportStatusSchema,
  records: z.array(normalizedInboundEmailSchema),
  notes: z.array(z.string()).default([])
});

export const telegramChannelNormalizationSchema = z.object({
  channelKey: z.literal("telegram"),
  surface: z.literal("telegram"),
  supportStatus: channelAdapterSupportStatusSchema,
  records: z.array(normalizedTelegramInputSchema),
  notes: z.array(z.string()).default([])
});

export const mockedFutureChannelNormalizationSchema = z.object({
  channelKey: z.enum([
    "meetings_ingest",
    "microsoft_365_inbox",
    "slack",
    "whatsapp",
    "openclaw"
  ]),
  surface: z.enum(["meetings", "microsoft_365", "slack", "whatsapp", "openclaw"]),
  supportStatus: z.enum(["mocked", "planned"]),
  records: z.array(z.never()).default([]),
  notes: z.array(z.string()).default([])
});

export const channelNormalizationResultSchema = z.union([
  emailChannelNormalizationSchema,
  telegramChannelNormalizationSchema,
  mockedFutureChannelNormalizationSchema
]);

export type ChannelAdapterKey = z.infer<typeof channelAdapterKeySchema>;
export type ChannelAdapterSurface = z.infer<typeof channelAdapterSurfaceSchema>;
export type ChannelAdapterSupportStatus = z.infer<typeof channelAdapterSupportStatusSchema>;
export type ChannelAdapterDescriptor = z.infer<typeof channelAdapterDescriptorSchema>;
export type EmailChannelNormalization = z.infer<typeof emailChannelNormalizationSchema>;
export type TelegramChannelNormalization = z.infer<typeof telegramChannelNormalizationSchema>;
export type MockedFutureChannelNormalization = z.infer<typeof mockedFutureChannelNormalizationSchema>;
export type ChannelNormalizationResult = z.infer<typeof channelNormalizationResultSchema>;
