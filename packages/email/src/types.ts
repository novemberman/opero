export type EmailMessage = {
  to: string;
  subject: string;
  text: string;
  html?: string;
  /**
   * Provider idempotency key. Safe retries of the same logical message must not
   * create duplicate deliveries.
   */
  idempotencyKey?: string;
  /** Optional template key for audit / status tracking. */
  templateKey?: string;
  /** Optional tenant scope. System mail (auth) may omit. */
  organizationId?: string;
};

export type EmailSendResult = {
  providerMessageId?: string;
  idempotencyKey: string;
};

export type EmailProviderName = "resend" | "dev" | "mock";

export interface EmailProvider {
  readonly name: EmailProviderName;
  send(message: EmailMessage): Promise<EmailSendResult>;
}

export type OutboundEmailStatus =
  | "QUEUED"
  | "SENDING"
  | "SENT"
  | "DELIVERED"
  | "BOUNCED"
  | "COMPLAINED"
  | "FAILED"
  | "SUPPRESSED";

export type InboundEmailRoute =
  | "SUPPORT"
  | "BILLING"
  | "OPERATIONS"
  | "SECURITY"
  | "UNKNOWN";

export type EmailSuppressionReason = "HARD_BOUNCE" | "COMPLAINT" | "MANUAL";

export const OPERO_EMAIL_DOMAIN = "opero.africa";

export const OPERATIONAL_INBOUND_ADDRESSES = {
  support: `support@${OPERO_EMAIL_DOMAIN}`,
  billing: `billing@${OPERO_EMAIL_DOMAIN}`,
  operations: `operations@${OPERO_EMAIL_DOMAIN}`,
  security: `security@${OPERO_EMAIL_DOMAIN}`,
} as const;

/** Max attachment bytes accepted for inbound processing (per file). */
export const INBOUND_ATTACHMENT_MAX_BYTES = 10 * 1024 * 1024;

/** Allowed inbound attachment MIME prefixes / exact types. */
export const INBOUND_ATTACHMENT_ALLOWED_MIME = [
  "application/pdf",
  "image/png",
  "image/jpeg",
  "text/plain",
  "text/csv",
] as const;
