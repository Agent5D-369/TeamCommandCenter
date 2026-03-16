import {
  buildVaultInboxNormalizedEmail,
  type NormalizedInboundEmail,
  type VaultInboxFixtureEvent
} from "@operator-inbox/shared";
import type { VaultInboxMailProvider } from "./mail-provider";

export function createVaultInboxMailProvider(): VaultInboxMailProvider {
  return {
    key: "vault_inbox",
    async normalize(payload: VaultInboxFixtureEvent): Promise<NormalizedInboundEmail[]> {
      return [buildVaultInboxNormalizedEmail(payload)];
    }
  };
}
