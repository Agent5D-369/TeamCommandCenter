import type { NormalizedTelegramInput } from "@operator-inbox/shared";

export interface ChannelAdapter<TPayload = unknown> {
  key: "telegram";
  normalize(payload: TPayload): Promise<NormalizedTelegramInput[]>;
}
