import type {
  ChannelAdapterDescriptor,
  GmailReadonlyFixturePayload,
  NormalizedInboundEmail,
  VaultInboxFixtureEvent
} from "@operator-inbox/shared";
import { createGmailReadonlyMailProvider } from "../mail-intake/gmail-readonly-provider";
import { createVaultInboxMailProvider } from "../mail-intake/vault-inbox-provider";
import type { ChannelAdapter } from "./channel-adapter";

const vaultInboxDescriptor: ChannelAdapterDescriptor = {
  key: "vault_inbox",
  surface: "email",
  supportStatus: "implemented",
  displayName: "Vault Inbox",
  description: "Primary v1 forwarding, CC, and BCC email intake path."
};

const gmailReadonlyDescriptor: ChannelAdapterDescriptor = {
  key: "gmail_oauth_readonly",
  surface: "email",
  supportStatus: "mocked",
  displayName: "Gmail OAuth Read-only",
  description: "Fixture-driven read-only Gmail adapter scaffold for later provider wiring."
};

export function createVaultInboxChannelAdapter(): ChannelAdapter<VaultInboxFixtureEvent, NormalizedInboundEmail> {
  const provider = createVaultInboxMailProvider();

  return {
    descriptor: vaultInboxDescriptor,
    async normalize(payload: VaultInboxFixtureEvent) {
      return {
        channelKey: vaultInboxDescriptor.key,
        surface: vaultInboxDescriptor.surface,
        supportStatus: vaultInboxDescriptor.supportStatus,
        records: await provider.normalize(payload),
        notes: ["Implemented production capture surface for Phase 1."]
      };
    }
  };
}

export function createGmailOauthReadonlyChannelAdapter(): ChannelAdapter<GmailReadonlyFixturePayload, NormalizedInboundEmail> {
  const provider = createGmailReadonlyMailProvider();

  return {
    descriptor: gmailReadonlyDescriptor,
    async normalize(payload: GmailReadonlyFixturePayload) {
      return {
        channelKey: gmailReadonlyDescriptor.key,
        surface: gmailReadonlyDescriptor.surface,
        supportStatus: gmailReadonlyDescriptor.supportStatus,
        records: await provider.normalize(payload),
        notes: [
          "Read-only Gmail remains fixture-driven in v1.",
          "No live credentials or mailbox-write behavior are introduced here."
        ]
      };
    }
  };
}
