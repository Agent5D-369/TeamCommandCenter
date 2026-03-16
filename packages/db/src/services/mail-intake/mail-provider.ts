import type {
  GmailReadonlyFixturePayload,
  NormalizedInboundEmail,
  VaultInboxFixtureEvent
} from "@operator-inbox/shared";

export interface MailProvider<TPayload = unknown> {
  key: "vault_inbox" | "gmail_readonly";
  normalize(payload: TPayload): Promise<NormalizedInboundEmail[]>;
}

export type VaultInboxMailProvider = MailProvider<VaultInboxFixtureEvent>;
export type GmailReadonlyMailProvider = MailProvider<GmailReadonlyFixturePayload>;
