import { describe, expect, it } from "vitest";
import {
  buildDiagnosticCompletionEmail,
  buildPaymentReceiptEmail,
  buildReportAvailabilityEmail,
  buildSecurityNotificationEmail,
  buildSubscriptionRenewalReminderEmail,
  buildTeamInvitationEmail,
  buildVerificationEmail,
} from "./templates.js";
import { shouldSuppressSend } from "./suppression.js";
import { MockEmailProvider } from "./mock-provider.js";

describe("templates and suppression", () => {
  it("builds required transactional templates with idempotency keys", () => {
    const verify = buildVerificationEmail({
      to: "user@example.com",
      appOrigin: "https://app.opero.africa",
      token: "tok_1",
      ttlHours: 24,
    });
    expect(verify.templateKey).toBe("account_verification");
    expect(verify.idempotencyKey).toBe("email-verify/tok_1");
    expect(verify.html).toContain("Verify email");

    expect(
      buildTeamInvitationEmail({
        to: "a@b.co",
        organizationName: "Acme",
        inviteUrl: "https://app.opero.africa/invites/1",
        invitationId: "inv_1",
        organizationId: "org_1",
      }).templateKey,
    ).toBe("team_invitation");

    expect(
      buildDiagnosticCompletionEmail({
        to: "a@b.co",
        organizationId: "org_1",
        diagnosticRunId: "run_1",
        reportUrl: "https://app.opero.africa/d/1",
      }).templateKey,
    ).toBe("diagnostic_completion");

    expect(
      buildReportAvailabilityEmail({
        to: "a@b.co",
        organizationId: "org_1",
        reportId: "rep_1",
        reportUrl: "https://app.opero.africa/r/1",
      }).templateKey,
    ).toBe("report_availability");

    expect(
      buildPaymentReceiptEmail({
        to: "a@b.co",
        organizationId: "org_1",
        paymentId: "pay_1",
        amountLabel: "10,000.00",
        currency: "NGN",
      }).templateKey,
    ).toBe("payment_receipt");

    expect(
      buildSecurityNotificationEmail({
        to: "a@b.co",
        eventKey: "evt_1",
        summary: "New login from a new device.",
      }).templateKey,
    ).toBe("security_notification");
    expect(
      buildSubscriptionRenewalReminderEmail({
        to: "owner@example.com",
        organizationId: "00000000-0000-4000-8000-000000000001",
        subscriptionId: "00000000-0000-4000-8000-000000000002",
        planName: "Opero OS Starter",
        planCode: "OS_STARTER",
        periodEndLabel: "2026-12-01",
        renewUrl: "https://opero.africa/organizations/x/billing",
        dayKey: "2026-11-29",
      }).templateKey,
    ).toBe("subscription_renewal_reminder");
  });

  it("suppresses sends for hard-bounce addresses", () => {
    const hit = shouldSuppressSend("User@Example.com", [
      { emailNormalized: "user@example.com", reason: "HARD_BOUNCE" },
    ]);
    expect(hit?.reason).toBe("HARD_BOUNCE");
  });

  it("mock provider records idempotent sends without network", async () => {
    const provider = new MockEmailProvider();
    const result = await provider.send({
      to: "a@b.co",
      subject: "Hi",
      text: "Hello",
      idempotencyKey: "k1",
    });
    expect(result.providerMessageId).toMatch(/^mock_/);
    expect(provider.sent).toHaveLength(1);
  });
});
