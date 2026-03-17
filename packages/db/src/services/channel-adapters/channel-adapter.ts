import type {
  ChannelAdapterDescriptor,
  ChannelAdapterKey,
  ChannelAdapterSupportStatus,
  ChannelAdapterSurface
} from "@operator-inbox/shared";

export type ChannelAdapterNormalizationResult<TRecord> = {
  channelKey: ChannelAdapterKey;
  surface: ChannelAdapterSurface;
  supportStatus: ChannelAdapterSupportStatus;
  records: TRecord[];
  notes: string[];
};

export interface ChannelAdapter<TPayload = unknown, TRecord = unknown> {
  descriptor: ChannelAdapterDescriptor;
  normalize(payload: TPayload): Promise<ChannelAdapterNormalizationResult<TRecord>>;
}

export function createMockChannelAdapter<TPayload = unknown>(descriptor: ChannelAdapterDescriptor, note: string): ChannelAdapter<TPayload, never> {
  return {
    descriptor,
    async normalize() {
      return {
        channelKey: descriptor.key,
        surface: descriptor.surface,
        supportStatus: descriptor.supportStatus,
        records: [],
        notes: [note]
      };
    }
  };
}
