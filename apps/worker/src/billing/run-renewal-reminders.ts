import { createHash } from "node:crypto";
import type { PrismaClient } from "@opero/database";
import {
  buildSubscriptionRenewalReminderEmail,
  computeEmailRetentionUntil,
  EMAIL_SEND_JOB,
  normalizeEmailAddress,
  shouldSuppressSend,
} from "@opero/email";
import type { Queue } from "bullmq";
import { listSubscriptionsDueForRenewalReminder } from "./run-subscription-lifecycle";

function dayKey(at: Date): string {
  return at.toISOString().slice(0, 10);
}

/**
 * Enqueues renewal reminder emails to OWNER/ADMIN members.
 * Idempotent per subscription per UTC day. Never debits.
 */
export async function runRenewalReminderSweep(
  prisma: PrismaClient,
  emailQueue: Queue,
  opts: { fromAddress: string; appOrigin: string; retentionDays: number; at?: Date },
): Promise<{ due: number; emailed: number; suppressed: number; deduped: number }> {
  const at = opts.at ?? new Date();
  const due = await listSubscriptionsDueForRenewalReminder(prisma, 7, at);
  let emailed = 0;
  let suppressed = 0;
  let deduped = 0;

  for (const sub of due) {
    const admins = await prisma.membership.findMany({
      where: {
        organizationId: sub.organizationId,
        role: { in: ["OWNER", "ADMIN"] },
      },
      include: { user: { select: { email: true } } },
    });
    if (admins.length === 0) continue;

    const periodEndLabel = sub.currentPeriodEnd
      ? sub.currentPeriodEnd.toISOString().slice(0, 10)
      : "soon";
    const renewPath = `${opts.appOrigin.replace(/\/$/, "")}/organizations/${sub.organizationId}/billing`;

    for (const membership of admins) {
      const message = buildSubscriptionRenewalReminderEmail({
        to: membership.user.email,
        organizationId: sub.organizationId,
        subscriptionId: sub.id,
        planName: sub.plan.name,
        planCode: sub.plan.code,
        periodEndLabel,
        renewUrl: renewPath,
        dayKey: dayKey(at),
      });

      const idempotencyKey =
        message.idempotencyKey ??
        createHash("sha256")
          .update(`${message.to}\n${message.subject}\n${dayKey(at)}`)
          .digest("hex");

      const existing = await prisma.outboundEmailMessage.findUnique({
        where: { idempotencyKey },
      });
      if (existing) {
        deduped += 1;
        continue;
      }

      const toAddressNormalized = normalizeEmailAddress(message.to);
      const suppressions = await prisma.emailSuppression.findMany({
        where: { emailNormalized: toAddressNormalized },
        select: { emailNormalized: true, reason: true },
      });
      const suppressedReason = shouldSuppressSend(
        toAddressNormalized,
        suppressions.map((s) => ({
          emailNormalized: s.emailNormalized,
          reason: s.reason as "HARD_BOUNCE" | "COMPLAINT" | "MANUAL",
        })),
      );

      const bodySha256 = createHash("sha256")
        .update(`${message.subject}\n${message.text}\n${message.html ?? ""}`)
        .digest("hex");
      const retentionUntil = computeEmailRetentionUntil(at, opts.retentionDays);

      if (suppressedReason) {
        await prisma.outboundEmailMessage.create({
          data: {
            organizationId: sub.organizationId,
            toAddressNormalized,
            fromAddress: opts.fromAddress,
            subject: message.subject.slice(0, 998),
            templateKey: message.templateKey,
            idempotencyKey,
            status: "SUPPRESSED",
            bodySha256,
            lastErrorCode: `SUPPRESSED_${suppressedReason.reason}`,
            retentionUntil,
            legalHold: false,
          },
        });
        suppressed += 1;
        continue;
      }

      const row = await prisma.outboundEmailMessage.create({
        data: {
          organizationId: sub.organizationId,
          toAddressNormalized,
          fromAddress: opts.fromAddress,
          subject: message.subject.slice(0, 998),
          templateKey: message.templateKey,
          idempotencyKey,
          status: "QUEUED",
          bodySha256,
          retentionUntil,
          legalHold: false,
        },
      });

      await emailQueue.add(
        EMAIL_SEND_JOB,
        {
          outboundEmailId: row.id,
          organizationId: sub.organizationId,
          to: message.to,
          subject: message.subject,
          text: message.text,
          html: message.html,
          idempotencyKey,
          templateKey: message.templateKey ?? null,
        },
        {
          jobId: `email:${idempotencyKey}`,
          attempts: 3,
          backoff: { type: "exponential", delay: 2_000 },
          removeOnComplete: 1000,
          removeOnFail: 5000,
        },
      );

      await prisma.auditEvent.create({
        data: {
          organizationId: sub.organizationId,
          action: "billing.subscription_renewal_reminder",
          entityType: "subscription",
          entityId: sub.id,
          metadata: {
            planCode: sub.plan.code,
            currentPeriodEnd: sub.currentPeriodEnd,
            autoDebit: false,
            renewalPath: "SUBSCRIPTION_RENEW_checkout",
            outboundEmailId: row.id,
            source: "worker_renewal_reminder_sweep",
          },
        },
      });

      emailed += 1;
    }
  }

  return { due: due.length, emailed, suppressed, deduped };
}
