export type {
  EmailMessage,
  EmailProvider,
  EmailProviderName,
  EmailSendResult,
  EmailSuppressionReason,
  InboundEmailRoute,
  OutboundEmailStatus,
} from "./types.js";

export {
  INBOUND_ATTACHMENT_ALLOWED_MIME,
  INBOUND_ATTACHMENT_MAX_BYTES,
  OPERATIONAL_INBOUND_ADDRESSES,
  OPERO_EMAIL_DOMAIN,
} from "./types.js";

export {
  buildSafeEmailAuditMetadata,
  normalizeEmailAddress,
  redactEmailSecrets,
} from "./redact.js";

export {
  EMAIL_MAX_ATTEMPTS,
  EMAIL_RETRYABLE_HTTP,
  emailBackoffMs,
  isRetryableEmailHttpStatus,
} from "./retry.js";

export {
  shouldSuppressSend,
  suppressionReasonFromProviderEvent,
  type SuppressionRecord,
} from "./suppression.js";

export {
  isAllowedInboundAttachment,
  isLikelyUptimeRobotAlert,
  resolveInboundRoute,
  routeInboundRecipient,
} from "./inbound-routing.js";

export {
  RESEND_INBOUND_WEBHOOK_EVENTS,
  RESEND_OUTBOUND_WEBHOOK_EVENTS,
  mapResendEventToOutboundStatus,
  verifyResendWebhook,
  type ResendWebhookHeaders,
  type VerifiedResendWebhook,
} from "./webhook-verify.js";

export {
  buildDiagnosticCompletionEmail,
  buildPasswordResetEmail,
  buildPaymentReceiptEmail,
  buildReportAvailabilityEmail,
  buildSecurityNotificationEmail,
  buildSubscriptionRenewalReminderEmail,
  buildTeamInvitationEmail,
  buildVerificationEmail,
} from "./templates.js";

export { MockEmailProvider } from "./mock-provider.js";

export {
  RESEND_API_BASE_URL,
  RESEND_DEFAULT_TIMEOUT_MS,
  ResendEmailProvider,
  ResendEmailProviderError,
  type ResendFetchLike,
  type ResendProviderOptions,
} from "./resend-provider.js";

export {
  assertSafeAttachmentFilename,
  sanitizeAttachmentFilename,
} from "./filenames.js";

export {
  assertInboundAttachmentKeyAccess,
  buildInboundAttachmentAcceptedKey,
  buildInboundAttachmentQuarantineKey,
} from "./quarantine-paths.js";

export {
  EICAR_TEST_STRING,
  MockInboundAttachmentSource,
  ResendReceivingClient,
  mockEicarAttachment,
  type InboundAttachmentDescriptor,
  type InboundAttachmentSource,
  type ResendReceivingFetchLike,
} from "./receiving-client.js";

export {
  EMAIL_RETENTION_DAYS_DEFAULT,
  computeEmailRetentionUntil,
  isEmailPurgeEligible,
} from "./retention.js";

export const EMAIL_QUEUE_NAME = "email";
export const EMAIL_SEND_JOB = "email.send";
export const EMAIL_INBOUND_HYDRATE_JOB = "email.inbound.hydrate";
export const EMAIL_PURGE_JOB = "email.purge";
