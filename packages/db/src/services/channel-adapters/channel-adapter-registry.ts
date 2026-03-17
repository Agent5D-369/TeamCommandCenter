import type { ChannelAdapterKey } from "@operator-inbox/shared";
import type { ChannelAdapterNormalizationResult } from "./channel-adapter";
import { createVaultInboxChannelAdapter, createGmailOauthReadonlyChannelAdapter } from "./email-channel-adapters";
import {
  createMeetingsChannelAdapter,
  createMicrosoft365InboxChannelAdapter,
  createOpenClawChannelAdapter,
  createSlackChannelAdapter,
  createWhatsAppChannelAdapter
} from "./future-channel-adapters";
import { createTelegramChannelAdapter } from "./telegram-channel-adapter";

export function createChannelAdapterRegistry() {
  const adapters = [
    createVaultInboxChannelAdapter(),
    createGmailOauthReadonlyChannelAdapter(),
    createTelegramChannelAdapter(),
    createMeetingsChannelAdapter(),
    createMicrosoft365InboxChannelAdapter(),
    createSlackChannelAdapter(),
    createWhatsAppChannelAdapter(),
    createOpenClawChannelAdapter()
  ] as const;

  const adapterMap = new Map(adapters.map((adapter) => [adapter.descriptor.key, adapter]));

  return {
    listDescriptors() {
      return adapters.map((adapter) => adapter.descriptor);
    },

    getAdapter(key: ChannelAdapterKey) {
      return adapterMap.get(key) ?? null;
    }
  };
}

export type GenericChannelNormalizationResult = ChannelAdapterNormalizationResult<unknown>;
