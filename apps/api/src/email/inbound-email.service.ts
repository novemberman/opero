import { InjectQueue } from "@nestjs/bullmq";
import { Inject, Injectable, Logger } from "@nestjs/common";
import { ConfigService } from "@nestjs/config";
import type { PrismaClient } from "@opero/database";
import {
  EMAIL_INBOUND_HYDRATE_JOB,
  EMAIL_QUEUE_NAME,
  computeEmailRetentionUntil,
  isLikelyUptimeRobotAlert,
  normalizeEmailAddress,
  resolveInboundRoute,
  type VerifiedResendWebhook,
} from "@opero/email";
import type { Queue } from "bullmq";
import type { ApiEnv } from "../config/env";
import { PRISMA_CLIENT } from "../database/database.constants";

@Injectable()
export class InboundEmailService {
  private readonly logger = new Logger(InboundEmailService.name);

  constructor(
    @Inject(PRISMA_CLIENT) private readonly prisma: PrismaClient,
    private readonly config: ConfigService<ApiEnv, true>,
    @InjectQueue(EMAIL_QUEUE_NAME) private readonly emailQueue: Queue,
  ) {}

  /**
   * Idempotent ingestion of Resend email.received metadata.
   * Body/attachments are fetched later by an authorized worker path (not in webhook).
   * Operational routes never set organizationId (no cross-tenant exposure).
   */
  async ingestReceivedEvent(input: {
    event: VerifiedResendWebhook;
    providerEventId: string;
  }): Promise<{ inboundEmailId: string; deduped: boolean; route: string }> {
    if (input.event.type !== "email.received") {
      throw new Error(`Unexpected inbound event type: ${input.event.type}`);
    }
    const data = (input.event.data ?? {}) as Record<string, unknown>;
    const providerEmailId = String(data.email_id ?? data.id ?? "");
    if (!providerEmailId) {
      throw new Error("email.received missing email_id");
    }

    const existing = await this.prisma.inboundEmailMessage.findFirst({
      where: {
        OR: [{ providerEmailId }, { providerEventId: input.providerEventId }],
      },
    });
    if (existing) {
      return { inboundEmailId: existing.id, deduped: true, route: existing.route };
    }

    const toRaw = data.to;
    const recipients = Array.isArray(toRaw)
      ? toRaw.map((v) => String(v))
      : typeof toRaw === "string"
        ? [toRaw]
        : [];
    const { route, matchedRecipient } = resolveInboundRoute(recipients);
    const fromAddress = normalizeEmailAddress(String(data.from ?? "unknown@invalid"));
    const subject = String(data.subject ?? "").slice(0, 998);
    const attachments = Array.isArray(data.attachments) ? data.attachments : [];
    const retentionDays = this.config.get("EMAIL_RETENTION_DAYS", { infer: true });
    const retentionUntil = computeEmailRetentionUntil(new Date(), retentionDays);

    const uptimeRobot = isLikelyUptimeRobotAlert({ from: fromAddress, subject });

    const row = await this.prisma.inboundEmailMessage.create({
      data: {
        organizationId: null,
        providerEmailId,
        providerEventId: input.providerEventId,
        route,
        recipientAddress: matchedRecipient ?? recipients[0] ?? "unknown",
        fromAddress,
        subject,
        hasAttachments: attachments.length > 0,
        attachmentCount: attachments.length,
        scanStatus: attachments.length > 0 ? "PENDING" : "SKIPPED",
        retentionUntil,
        legalHold: false,
        metadata: {
          providerEventType: input.event.type,
          recipientCount: recipients.length,
          attachmentCount: attachments.length,
          uptimeRobotAlert: uptimeRobot,
        },
      },
    });

    await this.prisma.auditEvent.create({
      data: {
        organizationId: null,
        action: "email.inbound.received",
        entityType: "inbound_email_message",
        entityId: row.id,
        metadata: {
          route,
          uptimeRobotAlert: uptimeRobot,
          hasAttachments: attachments.length > 0,
        },
      },
    });

    if (attachments.length > 0) {
      await this.emailQueue.add(
        EMAIL_INBOUND_HYDRATE_JOB,
        {
          inboundEmailId: row.id,
          organizationId: null,
          providerEmailId,
        },
        {
          jobId: `email-hydrate:${row.id}`,
          attempts: 3,
          backoff: { type: "exponential", delay: 2_000 },
          removeOnComplete: 1000,
          removeOnFail: 5000,
        },
      );
    }

    this.logger.log(
      `Inbound email ingested id=${row.id} route=${route} uptimeRobot=${uptimeRobot}`,
    );
    return { inboundEmailId: row.id, deduped: false, route };
  }
}
