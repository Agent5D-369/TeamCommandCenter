import { describe, expect, it } from "vitest";
import vaultInboxThreadingFixture from "../../../fixtures/email/vault-inbox-threading.json";
import gmailReadonlyFixture from "../../../fixtures/email/gmail-readonly-simulator.json";
import { createGmailReadonlyMailProvider } from "../src/services/mail-intake/gmail-readonly-provider";
import { createVaultInboxMailProvider } from "../src/services/mail-intake/vault-inbox-provider";

describe("mail provider adapters", () => {
  it("normalizes vault inbox fixture events into inbound email envelopes", async () => {
    const provider = createVaultInboxMailProvider();
    const messages = await provider.normalize(vaultInboxThreadingFixture.events[0]);

    expect(messages).toHaveLength(1);
    expect(messages[0]?.providerKey).toBe("vault_inbox");
    expect(messages[0]?.routedMailboxAddress).toBe("vault+quicklaunch-demo@vault.quicklaunch.local");
  });

  it("normalizes gmail readonly fixtures without live credentials", async () => {
    const provider = createGmailReadonlyMailProvider();
    const messages = await provider.normalize(gmailReadonlyFixture);

    expect(messages).toHaveLength(1);
    expect(messages[0]?.providerKey).toBe("gmail_readonly");
    expect(messages[0]?.sourceIdentifiers.gmailMessageId).toBe("gmail-msg-001");
  });
});
