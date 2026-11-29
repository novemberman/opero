import type { EmailMessage } from "./types.js";

const BRAND = "Opero";

function escapeHtml(value: string): string {
  return value
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#39;");
}

function brandedHtml(params: {
  title: string;
  greeting: string;
  paragraphs: string[];
  actionLabel?: string;
  actionUrl?: string;
  footer: string;
}): string {
  const paragraphs = params.paragraphs
    .map((p) => `<p style="margin:0 0 16px;line-height:1.5;color:#1f2937;">${escapeHtml(p)}</p>`)
    .join("");
  const action =
    params.actionLabel && params.actionUrl
      ? `<p style="margin:24px 0;">
          <a href="${escapeHtml(params.actionUrl)}"
             style="display:inline-block;background:#0f172a;color:#ffffff;text-decoration:none;padding:12px 20px;">
            ${escapeHtml(params.actionLabel)}
          </a>
        </p>
        <p style="margin:0 0 16px;line-height:1.5;color:#4b5563;font-size:14px;">
          Or open this link:<br>
          <a href="${escapeHtml(params.actionUrl)}" style="color:#0f172a;word-break:break-all;">
            ${escapeHtml(params.actionUrl)}
          </a>
        </p>`
      : "";
  return `<!DOCTYPE html>
<html lang="en">
<head><meta charset="utf-8"><title>${escapeHtml(params.title)}</title></head>
<body style="margin:0;padding:0;background:#f3f4f6;font-family:Georgia,'Times New Roman',serif;">
  <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="background:#f3f4f6;padding:32px 16px;">
    <tr><td align="center">
      <table role="presentation" width="100%" style="max-width:560px;background:#ffffff;border:1px solid #e5e7eb;">
        <tr><td style="padding:28px 32px 12px;font-size:28px;letter-spacing:0.04em;color:#0f172a;">${escapeHtml(BRAND)}</td></tr>
        <tr><td style="padding:8px 32px 0;font-size:20px;color:#111827;">${escapeHtml(params.title)}</td></tr>
        <tr><td style="padding:20px 32px 8px;font-size:16px;color:#1f2937;">
          <p style="margin:0 0 16px;line-height:1.5;">${escapeHtml(params.greeting)}</p>
          ${paragraphs}
          ${action}
          <p style="margin:24px 0 0;line-height:1.5;color:#6b7280;font-size:13px;">${escapeHtml(params.footer)}</p>
        </td></tr>
        <tr><td style="padding:8px 32px 28px;font-size:12px;color:#9ca3af;">${escapeHtml(BRAND)} transactional message</td></tr>
      </table>
    </td></tr>
  </table>
</body>
</html>`;
}

function message(input: {
  to: string;
  subject: string;
  textLines: string[];
  html: string;
  idempotencyKey: string;
  templateKey: string;
  organizationId?: string;
}): EmailMessage {
  return {
    to: input.to,
    subject: input.subject,
    text: input.textLines.join("\n"),
    html: input.html,
    idempotencyKey: input.idempotencyKey,
    templateKey: input.templateKey,
    organizationId: input.organizationId,
  };
}

export function buildVerificationEmail(input: {
  to: string;
  appOrigin: string;
  token: string;
  ttlHours: number;
}): EmailMessage {
  const actionUrl = `${input.appOrigin}/verify-email?token=${input.token}`;
  const ttl = Math.max(1, Math.floor(input.ttlHours));
  return message({
    to: input.to,
    subject: `Verify your ${BRAND} email`,
    templateKey: "account_verification",
    idempotencyKey: `email-verify/${input.token}`,
    textLines: [
      `Verify your ${BRAND} email`,
      "",
      `Please verify your email address for your ${BRAND} account:`,
      actionUrl,
      "",
      `This link expires in ${ttl} hour${ttl === 1 ? "" : "s"}.`,
      "",
      `If you did not create a ${BRAND} account, you can ignore this message.`,
      "",
      `— ${BRAND}`,
    ],
    html: brandedHtml({
      title: `Verify your ${BRAND} email`,
      greeting: `Please verify your email address for your ${BRAND} account.`,
      paragraphs: [`This link expires in ${ttl} hour${ttl === 1 ? "" : "s"}.`],
      actionLabel: "Verify email",
      actionUrl,
      footer: `If you did not create a ${BRAND} account, you can ignore this message.`,
    }),
  });
}

export function buildPasswordResetEmail(input: {
  to: string;
  appOrigin: string;
  token: string;
  ttlHours: number;
}): EmailMessage {
  const actionUrl = `${input.appOrigin}/reset-password?token=${input.token}`;
  const ttl = Math.max(1, Math.floor(input.ttlHours));
  return message({
    to: input.to,
    subject: `Reset your ${BRAND} password`,
    templateKey: "password_reset",
    idempotencyKey: `password-reset/${input.token}`,
    textLines: [
      `Reset your ${BRAND} password`,
      "",
      `We received a request to reset the password for your ${BRAND} account:`,
      actionUrl,
      "",
      `This link expires in ${ttl} hour${ttl === 1 ? "" : "s"}.`,
      "",
      `If you did not request a password reset, you can ignore this message. Your password will stay the same.`,
      "",
      `— ${BRAND}`,
    ],
    html: brandedHtml({
      title: `Reset your ${BRAND} password`,
      greeting: `We received a request to reset the password for your ${BRAND} account.`,
      paragraphs: [`This link expires in ${ttl} hour${ttl === 1 ? "" : "s"}.`],
      actionLabel: "Reset password",
      actionUrl,
      footer:
        "If you did not request a password reset, you can ignore this message. Your password will stay the same.",
    }),
  });
}

export function buildTeamInvitationEmail(input: {
  to: string;
  organizationName: string;
  inviteUrl: string;
  invitationId: string;
  organizationId: string;
}): EmailMessage {
  return message({
    to: input.to,
    organizationId: input.organizationId,
    subject: `You're invited to ${input.organizationName} on ${BRAND}`,
    templateKey: "team_invitation",
    idempotencyKey: `team-invite/${input.invitationId}`,
    textLines: [
      `You're invited to ${input.organizationName} on ${BRAND}`,
      "",
      `Accept your invitation:`,
      input.inviteUrl,
      "",
      `— ${BRAND}`,
    ],
    html: brandedHtml({
      title: `Join ${input.organizationName}`,
      greeting: `You've been invited to join ${input.organizationName} on ${BRAND}.`,
      paragraphs: ["Use the button below to accept the invitation."],
      actionLabel: "Accept invitation",
      actionUrl: input.inviteUrl,
      footer: `If you were not expecting this invitation, you can ignore this message.`,
    }),
  });
}

export function buildDiagnosticCompletionEmail(input: {
  to: string;
  organizationId: string;
  diagnosticRunId: string;
  reportUrl: string;
}): EmailMessage {
  return message({
    to: input.to,
    organizationId: input.organizationId,
    subject: `${BRAND} diagnostic complete`,
    templateKey: "diagnostic_completion",
    idempotencyKey: `diagnostic-complete/${input.diagnosticRunId}`,
    textLines: [
      `${BRAND} diagnostic complete`,
      "",
      `Your diagnostic run is ready:`,
      input.reportUrl,
      "",
      `— ${BRAND}`,
    ],
    html: brandedHtml({
      title: "Diagnostic complete",
      greeting: "Your Opero diagnostic run has finished.",
      paragraphs: ["Open the link below to review findings."],
      actionLabel: "View diagnostic",
      actionUrl: input.reportUrl,
      footer: "You received this because diagnostics completed for your organization.",
    }),
  });
}

export function buildReportAvailabilityEmail(input: {
  to: string;
  organizationId: string;
  reportId: string;
  reportUrl: string;
}): EmailMessage {
  return message({
    to: input.to,
    organizationId: input.organizationId,
    subject: `${BRAND} report is available`,
    templateKey: "report_availability",
    idempotencyKey: `report-available/${input.reportId}`,
    textLines: [
      `${BRAND} report is available`,
      "",
      input.reportUrl,
      "",
      `— ${BRAND}`,
    ],
    html: brandedHtml({
      title: "Report available",
      greeting: "Your Opero report is ready.",
      paragraphs: ["Use the button below to open the report."],
      actionLabel: "Open report",
      actionUrl: input.reportUrl,
      footer: "You received this because a report was published for your organization.",
    }),
  });
}

export function buildPaymentReceiptEmail(input: {
  to: string;
  organizationId: string;
  paymentId: string;
  amountLabel: string;
  currency: string;
}): EmailMessage {
  return message({
    to: input.to,
    organizationId: input.organizationId,
    subject: `${BRAND} payment receipt`,
    templateKey: "payment_receipt",
    idempotencyKey: `payment-receipt/${input.paymentId}`,
    textLines: [
      `${BRAND} payment receipt`,
      "",
      `Amount: ${input.amountLabel} ${input.currency}`,
      `Reference: ${input.paymentId}`,
      "",
      `— ${BRAND}`,
    ],
    html: brandedHtml({
      title: "Payment receipt",
      greeting: "Thank you. We received your payment.",
      paragraphs: [
        `Amount: ${input.amountLabel} ${input.currency}`,
        `Reference: ${input.paymentId}`,
      ],
      footer: "Keep this message for your records.",
    }),
  });
}

export function buildSecurityNotificationEmail(input: {
  to: string;
  organizationId?: string;
  eventKey: string;
  summary: string;
}): EmailMessage {
  return message({
    to: input.to,
    organizationId: input.organizationId,
    subject: `${BRAND} security notification`,
    templateKey: "security_notification",
    idempotencyKey: `security/${input.eventKey}`,
    textLines: [
      `${BRAND} security notification`,
      "",
      input.summary,
      "",
      `If you did not expect this, contact security@opero.africa.`,
      "",
      `— ${BRAND}`,
    ],
    html: brandedHtml({
      title: "Security notification",
      greeting: "A security-related event occurred on your Opero account.",
      paragraphs: [input.summary],
      footer: "If you did not expect this, contact security@opero.africa.",
    }),
  });
}

/** Manual OS subscription renewal reminder — never implies auto-debit. */
export function buildSubscriptionRenewalReminderEmail(input: {
  to: string;
  organizationId: string;
  subscriptionId: string;
  planName: string;
  planCode: string;
  periodEndLabel: string;
  renewUrl: string;
  dayKey: string;
}): EmailMessage {
  return message({
    to: input.to,
    organizationId: input.organizationId,
    subject: `${BRAND} subscription renewal reminder`,
    templateKey: "subscription_renewal_reminder",
    idempotencyKey: `subscription-renewal/${input.subscriptionId}/${input.dayKey}/${normalizeForIdempotency(input.to)}`,
    textLines: [
      `${BRAND} subscription renewal reminder`,
      "",
      `Your ${input.planName} (${input.planCode}) period ends on ${input.periodEndLabel}.`,
      "Renew with an explicitly authorized checkout. Opero does not auto-charge without a Direct Debit mandate.",
      "",
      `Renew: ${input.renewUrl}`,
      "",
      `— ${BRAND}`,
    ],
    html: brandedHtml({
      title: "Subscription renewal",
      greeting: `Your ${escapeHtml(input.planName)} subscription is approaching period end.`,
      paragraphs: [
        `Plan: ${input.planCode}`,
        `Period ends: ${input.periodEndLabel}`,
        "Renew with an explicitly authorized checkout. Opero does not auto-charge without a Direct Debit mandate.",
      ],
      actionLabel: "Renew Opero OS",
      actionUrl: input.renewUrl,
      footer: "This is a reminder only — no payment was taken.",
    }),
  });
}

function normalizeForIdempotency(email: string): string {
  return email.trim().toLowerCase();
}
