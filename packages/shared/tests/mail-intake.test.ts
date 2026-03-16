import { describe, expect, it } from "vitest";
import vaultInboxThreadingFixture from "../../../fixtures/email/vault-inbox-threading.json";
import gmailReadonlyFixture from "../../../fixtures/email/gmail-readonly-simulator.json";
import {
  buildGmailReadonlyNormalizedEmails,
  buildVaultInboxNormalizedEmail,
  computeEmailIdempotencyKey,
  computeEmailThreadKey,
  computeInboundEventKey
} from "../src";

describe("mail intake threading harness", () => {
  it("keeps reply chains and changed-subject replies on the same deterministic thread", () => {
    const [root, reply, , changedSubjectReply] = vaultInboxThreadingFixture.events.map((event) =>
      buildVaultInboxNormalizedEmail(event)
    );

    expect(computeEmailThreadKey(root).startsWith("subject:")).toBe(true);
    expect(computeEmailThreadKey(reply)).toBe("refs:msg-root-001@example.com");
    expect(computeEmailThreadKey(changedSubjectReply)).toBe(computeEmailThreadKey(reply));
  });

  it("deduplicates duplicate webhook events with the same normalized idempotency key", () => {
    const original = buildVaultInboxNormalizedEmail(vaultInboxThreadingFixture.events[1]);
    const duplicate = buildVaultInboxNormalizedEmail(vaultInboxThreadingFixture.events[4]);

    expect(computeInboundEventKey(original)).toBe(computeInboundEventKey(duplicate));
    expect(computeEmailIdempotencyKey(original)).toBe(computeEmailIdempotencyKey(duplicate));
  });

  it("captures attachment-heavy messages and gmail readonly scaffolds", () => {
    const attachmentHeavy = buildVaultInboxNormalizedEmail(vaultInboxThreadingFixture.events[5]);
    const gmailMessages = buildGmailReadonlyNormalizedEmails(gmailReadonlyFixture);

    expect(attachmentHeavy.attachments).toHaveLength(2);
    expect(gmailMessages[0]?.sourceIdentifiers.gmailThreadId).toBe("gmail-thread-001");
  });
});
