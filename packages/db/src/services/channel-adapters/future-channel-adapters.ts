import type { ChannelAdapterDescriptor } from "@operator-inbox/shared";
import { createMockChannelAdapter, type ChannelAdapter } from "./channel-adapter";

const meetingsDescriptor: ChannelAdapterDescriptor = {
  key: "meetings_ingest",
  surface: "meetings",
  supportStatus: "mocked",
  displayName: "Meetings Ingest",
  description: "Future meeting transcript or notes ingestion adapter."
};

const microsoft365Descriptor: ChannelAdapterDescriptor = {
  key: "microsoft_365_inbox",
  surface: "microsoft_365",
  supportStatus: "mocked",
  displayName: "Microsoft 365 Inbox",
  description: "Future read-only Microsoft 365 inbox adapter."
};

const slackDescriptor: ChannelAdapterDescriptor = {
  key: "slack",
  surface: "slack",
  supportStatus: "mocked",
  displayName: "Slack",
  description: "Future sanctioned Slack channel capture adapter."
};

const whatsappDescriptor: ChannelAdapterDescriptor = {
  key: "whatsapp",
  surface: "whatsapp",
  supportStatus: "mocked",
  displayName: "WhatsApp",
  description: "Future sanctioned WhatsApp intake adapter."
};

const openClawDescriptor: ChannelAdapterDescriptor = {
  key: "openclaw",
  surface: "openclaw",
  supportStatus: "mocked",
  displayName: "OpenClaw Channel Adapter",
  description: "Future OpenClaw-backed adapter seam without a hard v1 runtime dependency."
};

export function createMeetingsChannelAdapter(): ChannelAdapter {
  return createMockChannelAdapter(
    meetingsDescriptor,
    "Meetings ingest is a future portal. It should normalize transcripts or notes into Interactions later."
  );
}

export function createMicrosoft365InboxChannelAdapter(): ChannelAdapter {
  return createMockChannelAdapter(
    microsoft365Descriptor,
    "Microsoft 365 remains a future read-only inbox adapter with no v1 credentials or runtime wiring."
  );
}

export function createSlackChannelAdapter(): ChannelAdapter {
  return createMockChannelAdapter(
    slackDescriptor,
    "Slack remains unimplemented in v1. Future capture must still normalize into Interaction records and flow through Approval Inbox."
  );
}

export function createWhatsAppChannelAdapter(): ChannelAdapter {
  return createMockChannelAdapter(
    whatsappDescriptor,
    "WhatsApp remains unimplemented in v1. Future capture must preserve governed, source-backed intake semantics."
  );
}

export function createOpenClawChannelAdapter(): ChannelAdapter {
  return createMockChannelAdapter(
    openClawDescriptor,
    "OpenClaw is intentionally not a hard runtime dependency in v1. This seam exists only to preserve future swappability."
  );
}
