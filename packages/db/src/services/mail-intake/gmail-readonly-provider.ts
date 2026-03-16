import {
  buildGmailReadonlyNormalizedEmails,
  type GmailReadonlyFixturePayload,
  type NormalizedInboundEmail
} from "@operator-inbox/shared";
import type { GmailReadonlyMailProvider } from "./mail-provider";

export function createGmailReadonlyMailProvider(): GmailReadonlyMailProvider {
  return {
    key: "gmail_readonly",
    async normalize(payload: GmailReadonlyFixturePayload): Promise<NormalizedInboundEmail[]> {
      return buildGmailReadonlyNormalizedEmails(payload);
    }
  };
}
