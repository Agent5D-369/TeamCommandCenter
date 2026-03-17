import type {
  ChannelAdapterDescriptor,
  NormalizedTelegramInput
} from "@operator-inbox/shared";
import { createTelegramChannelAdapter as createTelegramPortalNormalizer } from "../telegram-portal/telegram-channel-adapter";
import type { ChannelAdapter } from "./channel-adapter";

const telegramDescriptor: ChannelAdapterDescriptor = {
  key: "telegram",
  surface: "telegram",
  supportStatus: "implemented",
  displayName: "Telegram Portal",
  description: "Phase 1 DM, designated full-capture, and mention-only capture adapter."
};

export function createTelegramChannelAdapter(): ChannelAdapter<unknown, NormalizedTelegramInput> {
  const normalizer = createTelegramPortalNormalizer();

  return {
    descriptor: telegramDescriptor,
    async normalize(payload: unknown) {
      return {
        channelKey: telegramDescriptor.key,
        surface: telegramDescriptor.surface,
        supportStatus: telegramDescriptor.supportStatus,
        records: await normalizer.normalize(payload),
        notes: ["Implemented production capture surface for sanctioned Telegram sources in v1."]
      };
    }
  };
}
