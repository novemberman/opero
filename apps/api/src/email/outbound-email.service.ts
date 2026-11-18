import { createHash } from "node:crypto";
import { InjectQueue } from "@nestjs/bullmq";
import { Inject, Injectable, Logger } from "@nestjs/common";
import { ConfigService } from "@nestjs/config";
import type { PrismaClient } from "@opero/database";
import {
  EMAIL_QUEUE_NAME,
  EMAIL_SEND_JOB,
  computeEmailRetentionUntil,
  normalizeEmailAddress,
  shouldSuppressSend,
  type EmailMessage,
} from "@opero/email";
import type { Queue } from "bullmq";
import type { ApiEnv } from "../config/env";
import { PRISMA_CLIENT } from "../database/database.constants";

export type QueueOutboundEmailResult = {
  outboundEmailId: string;
  status: "QUEUED" | "SUPPRESSED" | "DEDUPED";
};

@Injectable()
export class OutboundEmailService {
  private readonly logger = new Logger(OutboundEmailService.name);

  constructor(
    @Inject(PRISMA_CLIENT) private readonly prisma: PrismaClient,
    private readonly config: ConfigService<ApiEnv, true>,
    @InjectQueue(EMAIL_QUEUE_NAME) private readonly emailQueue: Queue,
  ) {}

  /**
   * Persist an outbound row and enqueue delivery. Idempotent on idempotencyKey.
   * Does not send synchronously — worker performs provider call.
   */
  async enqueue(message: EmailMessage): Promise<QueueOutboundEmailResult> {
    const idempotencyKey =
      message.idempotencyKey?.trim() ||
      createHash("sha256")
        .update(`${message.to}\n${message.subject}\n${message.text}`)
        .digest("hex");
    const toAddressNormalized = normalizeEmailAddress(message.to);
    const fromAddress =
      this.config.get("MAIL_FROM_ADDRESS", { infer: true })?.trim() ||
      "Opero <noreply@opero.africa>";
    const bodySha256 = createHash("sha256")
      .update(`${message.subject}\n${message.text}\n${message.html ?? ""}`)
      .digest("hex");

    const suppressions = await this.prisma.emailSuppression.findMany({
      where: { emailNormalized: toAddressNormalized },
      select: { emailNormalized: true, reason: true },
    });
    const suppressed = shouldSuppressSend(
      toAddressNormalized,
      suppressions.map((s: { emailNormalized: string; reason: "HARD_BOUNCE" | "COMPLAINT" | "MANUAL" }) => ({
        emailNormalized: s.emailNormalized,
        reason: s.reason,
      })),
    );

    const existing = await this.prisma.outboundEmailMessage.findUnique({
      where: { idempotencyKey },
    });
    if (existing) {
      return { outboundEmailId: existing.id, status: "DEDUPED" };
    }

    const retentionDays = this.config.get("EMAIL_RETENTION_DAYS", { infer: true });
    const retentionUntil = computeEmailRetentionUntil(new Date(), retentionDays);

    if (suppressed) {
      const row = await this.prisma.outboundEmailMessage.create({
        data: {
          organizationId: message.organizationId,
          toAddressNormalized,
          fromAddress,
          subject: message.subject.slice(0, 998),
          templateKey: message.templateKey,
          idempotencyKey,
          status: "SUPPRESSED",
          bodySha256,
          lastErrorCode: `SUPPRESSED_${suppressed.reason}`,
          retentionUntil,
          legalHold: false,
        },
      });
      await this.prisma.auditEvent.create({
        data: {
          organizationId: message.organizationId,
          action: "email.outbound.suppressed",
          entityType: "outbound_email_message",
          entityId: row.id,
          metadata: {
            templateKey: message.templateKey ?? null,
            reason: suppressed.reason,
          },
        },
      });
      return { outboundEmailId: row.id, status: "SUPPRESSED" };
    }

    const row = await this.prisma.outboundEmailMessage.create({
      data: {
        organizationId: message.organizationId,
        toAddressNormalized,
        fromAddress,
        subject: message.subject.slice(0, 998),
        templateKey: message.templateKey,
        idempotencyKey,
        status: "QUEUED",
        bodySha256,
        retentionUntil,
        legalHold: false,
      },
    });

    await this.emailQueue.add(
      EMAIL_SEND_JOB,
      {
        outboundEmailId: row.id,
        organizationId: message.organizationId ?? null,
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

    await this.prisma.auditEvent.create({
      data: {
        organizationId: message.organizationId,
        action: "email.outbound.queued",
        entityType: "outbound_email_message",
        entityId: row.id,
        metadata: {
          templateKey: message.templateKey ?? null,
          toDomain: toAddressNormalized.split("@")[1] ?? null,
        },
      },
    });

    this.logger.log(`Queued outbound email ${row.id} template=${message.templateKey ?? "none"}`);
    return { outboundEmailId: row.id, status: "QUEUED" };
  }
}
