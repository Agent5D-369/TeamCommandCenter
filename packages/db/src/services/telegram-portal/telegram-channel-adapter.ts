import {
  normalizedTelegramInputSchema,
  telegramFixtureHarnessSchema,
  type NormalizedTelegramInput
} from "@operator-inbox/shared";
import type { ChannelAdapter } from "./channel-adapter";

export function createTelegramChannelAdapter(): ChannelAdapter<unknown> {
  return {
    key: "telegram",
    async normalize(payload: unknown): Promise<NormalizedTelegramInput[]> {
      const fixtureHarness = telegramFixtureHarnessSchema.safeParse(payload);

      if (fixtureHarness.success) {
        return fixtureHarness.data.events.map((event) => normalizedTelegramInputSchema.parse(event));
      }

      return [normalizedTelegramInputSchema.parse(payload)];
    }
  };
}
