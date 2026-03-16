import { createHash } from "node:crypto";
import { z } from "zod";

const emailAddressSchema = z.object({
  name: z.string().nullish(),
  email: z.string().email()
});

const emailAttachmentSchema = z.object({
  fileName: z.string().nullish(),
  contentType: z.string().nullish(),
  contentDisposition: z.string().nullish(),
  contentId: z.string().nullish(),
  sizeBytes: z.number().int().nonnegative().nullish(),
  sha256: z.string().nullish(),
  contentBase64: z.string().nullish(),
  isInline: z.boolean().default(false)
});

const inboundHeaderValueSchema = z.union([z.string(), z.array(z.string())]);

const baseNormalizedInboundEmailSchema = z.object({
  tenantSlug: z.string(),
  eventId: z.string(),
  providerKey: z.enum(["vault_inbox", "gmail_readonly"]),
  routedMailboxAddress: z.string().email(),
  headers: z.record(z.string(), inboundHeaderValueSchema),
  subject: z.string().nullish(),
  from: emailAddressSchema,
  to: z.array(emailAddressSchema),
  cc: z.array(emailAddressSchema).default([]),
  bcc: z.array(emailAddressSchema).default([]),
  bodyText: z.string().nullish(),
  bodyHtml: z.string().nullish(),
  rawEmail: z.string().nullish(),
  attachments: z.array(emailAttachmentSchema).default([]),
  messageId: z.string().nullish(),
  references: z.array(z.string()).default([]),
  inReplyTo: z.string().nullish(),
  sentAt: z.string().datetime().nullish(),
  receivedAt: z.string().datetime(),
  sourceIdentifiers: z.record(z.string(), z.unknown()).default({}),
  metadata: z.record(z.string(), z.unknown()).default({})
});

export const normalizedInboundEmailSchema = baseNormalizedInboundEmailSchema.transform((value) => ({
  ...value,
  cc: value.cc ?? [],
  bcc: value.bcc ?? [],
  attachments: value.attachments ?? [],
  references: value.references ?? [],
  sourceIdentifiers: value.sourceIdentifiers ?? {},
  metadata: value.metadata ?? {}
}));

export const vaultInboxFixtureEventSchema = z.object({
  tenantSlug: z.string(),
  eventId: z.string(),
  routedMailboxAddress: z.string().email(),
  receivedAt: z.string().datetime(),
  headers: z.record(z.string(), inboundHeaderValueSchema).default({}),
  message: z.object({
    subject: z.string().nullish(),
    from: emailAddressSchema,
    to: z.array(emailAddressSchema),
    cc: z.array(emailAddressSchema).default([]),
    bcc: z.array(emailAddressSchema).default([]),
    bodyText: z.string().nullish(),
    bodyHtml: z.string().nullish(),
    rawEmail: z.string().nullish(),
    attachments: z.array(emailAttachmentSchema).default([]),
    messageId: z.string().nullish(),
    references: z.array(z.string()).default([]),
    inReplyTo: z.string().nullish(),
    sentAt: z.string().datetime().nullish(),
    sourceIdentifiers: z.record(z.string(), z.unknown()).default({}),
    metadata: z.record(z.string(), z.unknown()).default({})
  })
});

export const gmailReadonlyFixturePayloadSchema = z.object({
  tenantSlug: z.string(),
  mailboxAddress: z.string().email(),
  syncCursor: z.string(),
  messages: z.array(
    z.object({
      eventId: z.string(),
      receivedAt: z.string().datetime(),
      gmailMessageId: z.string(),
      gmailThreadId: z.string(),
      headers: z.record(z.string(), inboundHeaderValueSchema).default({}),
      subject: z.string().nullish(),
      from: emailAddressSchema,
      to: z.array(emailAddressSchema),
      cc: z.array(emailAddressSchema).default([]),
      bcc: z.array(emailAddressSchema).default([]),
      bodyText: z.string().nullish(),
      bodyHtml: z.string().nullish(),
      rawEmail: z.string().nullish(),
      attachments: z.array(emailAttachmentSchema).default([]),
      messageId: z.string().nullish(),
      references: z.array(z.string()).default([]),
      inReplyTo: z.string().nullish(),
      sentAt: z.string().datetime().nullish(),
      metadata: z.record(z.string(), z.unknown()).default({})
    })
  )
});

export type EmailAddress = z.infer<typeof emailAddressSchema>;
export type EmailAttachment = z.infer<typeof emailAttachmentSchema>;
export type NormalizedInboundEmail = z.infer<typeof normalizedInboundEmailSchema>;
export type VaultInboxFixtureEvent = z.infer<typeof vaultInboxFixtureEventSchema>;
export type GmailReadonlyFixturePayload = z.infer<typeof gmailReadonlyFixturePayloadSchema>;

function normalizeEmailAddress(value: string | null | undefined) {
  return value?.trim().toLowerCase() ?? "";
}

function normalizeMessageId(value: string | null | undefined) {
  return value?.trim().replace(/^<|>$/g, "").toLowerCase() ?? "";
}

function normalizeSubject(value: string | null | undefined) {
  return (value ?? "")
    .trim()
    .toLowerCase()
    .replace(/^(re|fw|fwd)\s*:\s*/gi, "")
    .replace(/\s+/g, " ");
}

function stableHash(parts: Array<string | number | boolean | null | undefined>) {
  return createHash("sha256")
    .update(parts.map((part) => String(part ?? "")).join("|"))
    .digest("hex")
    .slice(0, 24);
}

export function normalizeThreadReference(reference: string | null | undefined) {
  return normalizeMessageId(reference);
}

export function computeEmailParticipants(email: NormalizedInboundEmail) {
  const participants = [
    normalizeEmailAddress(email.from.email),
    ...email.to.map((address) => normalizeEmailAddress(address.email)),
    ...email.cc.map((address) => normalizeEmailAddress(address.email)),
    ...email.bcc.map((address) => normalizeEmailAddress(address.email))
  ].filter(Boolean);

  return [...new Set(participants)].sort();
}

export function computeEmailThreadKey(email: NormalizedInboundEmail) {
  const references = email.references.map(normalizeThreadReference).filter(Boolean);
  const inReplyTo = normalizeThreadReference(email.inReplyTo);
  const messageId = normalizeMessageId(email.messageId);

  if (references.length > 0) {
    return `refs:${references[0]}`;
  }

  if (inReplyTo) {
    return `reply:${inReplyTo}`;
  }

  const normalizedSubject = normalizeSubject(email.subject);
  const participants = computeEmailParticipants(email);
  const participantHash = stableHash(participants);

  if (normalizedSubject) {
    return `subject:${stableHash([normalizedSubject, participantHash])}`;
  }

  if (messageId) {
    return `message:${messageId}`;
  }

  return `fallback:${stableHash([
    email.providerKey,
    email.routedMailboxAddress,
    email.sentAt ?? email.receivedAt,
    email.bodyText ?? "",
    participantHash
  ])}`;
}

export function computeInboundEventKey(email: NormalizedInboundEmail) {
  return `email:${email.providerKey}:${email.eventId}`;
}

export function computeEmailIdempotencyKey(email: NormalizedInboundEmail) {
  return `email:${stableHash([
    email.tenantSlug,
    email.providerKey,
    email.routedMailboxAddress,
    normalizeMessageId(email.messageId) || "",
    computeEmailThreadKey(email),
    email.sentAt ?? "",
    normalizeEmailAddress(email.from.email),
    normalizeSubject(email.subject),
    stableHash([email.bodyText ?? "", email.bodyHtml ?? ""])
  ])}`;
}

export function computeMailProcessingIdempotencyKey(email: NormalizedInboundEmail) {
  return `process:${email.providerKey}:${stableHash([
    email.tenantSlug,
    email.eventId,
    email.routedMailboxAddress
  ])}`;
}

export function createRawEmailStorageKey(email: NormalizedInboundEmail) {
  return `mail/${email.tenantSlug}/${computeEmailThreadKey(email)}/${stableHash([
    email.eventId,
    email.messageId,
    email.receivedAt
  ])}.eml`;
}

export function createAttachmentStorageKey(email: NormalizedInboundEmail, attachment: EmailAttachment, index: number) {
  return `mail/${email.tenantSlug}/${computeEmailThreadKey(email)}/attachments/${index + 1}-${stableHash([
    attachment.fileName,
    attachment.sha256,
    attachment.sizeBytes
  ])}`;
}

export function buildVaultInboxNormalizedEmail(payload: unknown): NormalizedInboundEmail {
  const parsed = vaultInboxFixtureEventSchema.parse(payload);

  return normalizedInboundEmailSchema.parse({
    tenantSlug: parsed.tenantSlug,
    eventId: parsed.eventId,
    providerKey: "vault_inbox",
    routedMailboxAddress: parsed.routedMailboxAddress,
    headers: parsed.headers,
    subject: parsed.message.subject,
    from: parsed.message.from,
    to: parsed.message.to,
    cc: parsed.message.cc,
    bcc: parsed.message.bcc,
    bodyText: parsed.message.bodyText,
    bodyHtml: parsed.message.bodyHtml,
    rawEmail: parsed.message.rawEmail,
    attachments: parsed.message.attachments,
    messageId: parsed.message.messageId,
    references: parsed.message.references,
    inReplyTo: parsed.message.inReplyTo,
    sentAt: parsed.message.sentAt,
    receivedAt: parsed.receivedAt,
    sourceIdentifiers: parsed.message.sourceIdentifiers,
    metadata: parsed.message.metadata
  });
}

export function buildGmailReadonlyNormalizedEmails(payload: unknown): NormalizedInboundEmail[] {
  const parsed = gmailReadonlyFixturePayloadSchema.parse(payload);

  return parsed.messages.map((message) =>
    normalizedInboundEmailSchema.parse({
      tenantSlug: parsed.tenantSlug,
      eventId: message.eventId,
      providerKey: "gmail_readonly",
      routedMailboxAddress: parsed.mailboxAddress,
      headers: message.headers,
      subject: message.subject,
      from: message.from,
      to: message.to,
      cc: message.cc,
      bcc: message.bcc,
      bodyText: message.bodyText,
      bodyHtml: message.bodyHtml,
      rawEmail: message.rawEmail,
      attachments: message.attachments,
      messageId: message.messageId,
      references: message.references,
      inReplyTo: message.inReplyTo,
      sentAt: message.sentAt,
      receivedAt: message.receivedAt,
      sourceIdentifiers: {
        gmailMessageId: message.gmailMessageId,
        gmailThreadId: message.gmailThreadId
      },
      metadata: {
        ...message.metadata,
        syncCursor: parsed.syncCursor
      }
    })
  );
}
