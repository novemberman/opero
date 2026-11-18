import { Processor, WorkerHost } from "@nestjs/bullmq";
import { Inject, Logger } from "@nestjs/common";
import { ConfigService } from "@nestjs/config";
import type { PrismaClient } from "@opero/database";
import {
  EMAIL_PURGE_JOB,
  EMAIL_QUEUE_NAME,
  assertInboundAttachmentKeyAccess,
  isEmailPurgeEligible,
} from "@opero/email";
import type { ObjectStoragePort } from "@opero/object-storage";
import type { Job } from "bullmq";
import type { WorkerEnv } from "../config/env";
import { EMAIL_OBJECT_STORAGE, PRISMA_CLIENT } from "./email.constants";

type PurgeJobData = {
  requestedAt?: string;
  organizationId?: string | null;
  limit?: number;
};

@Processor(EMAIL_QUEUE_NAME)
export class EmailPurgeProcessor extends WorkerHost {
  private readonly logger = new Logger(EmailPurgeProcessor.name);

  constructor(
    @Inject(PRISMA_CLIENT) private readonly prisma: PrismaClient,
    @Inject(EMAIL_OBJECT_STORAGE) private readonly storage: ObjectStoragePort,
    private readonly config: ConfigService<WorkerEnv, true>,
  ) {
    super();
  }

  async process(job: Job<PurgeJobData>): Promise<{ purgedInbound: number; purgedOutbound: number }> {
    if (job.name !== EMAIL_PURGE_JOB) {
      return { purgedInbound: 0, purgedOutbound: 0 };
    }
    if (!this.config.get("EMAIL_PURGE_ENABLED", { infer: true })) {
      this.logger.log("Email purge skipped (EMAIL_PURGE_ENABLED=false)");
      return { purgedInbound: 0, purgedOutbound: 0 };
    }

    const at = job.data?.requestedAt ? new Date(job.data.requestedAt) : new Date();
    const limit = Math.min(Math.max(job.data?.limit ?? this.config.get("EMAIL_PURGE_BATCH_SIZE", { infer: true }), 1), 500);
    const organizationId = job.data?.organizationId;

    const purgedInbound = await this.purgeInbound({ at, limit, organizationId });
    const purgedOutbound = await this.purgeOutbound({ at, limit, organizationId });
    this.logger.log(`Email purge complete inbound=${purgedInbound} outbound=${purgedOutbound}`);
    return { purgedInbound, purgedOutbound };
  }

  private async purgeInbound(input: {
    at: Date;
    limit: number;
    organizationId?: string | null;
  }): Promise<number> {
    const rows = await this.prisma.inboundEmailMessage.findMany({
      where: {
        purgedAt: null,
        legalHold: false,
        retentionUntil: { lt: input.at },
        ...(input.organizationId === undefined
          ? {}
          : input.organizationId === null
            ? { organizationId: null }
            : { organizationId: input.organizationId }),
      },
      include: { attachments: true },
      orderBy: { retentionUntil: "asc" },
      take: input.limit,
    });

    let purged = 0;
    const quarantineBucket = process.env.S3_QUARANTINE_BUCKET ?? "opero-quarantine";
    const acceptedBucket = process.env.S3_DOCUMENTS_BUCKET ?? "opero-documents";

    for (const row of rows) {
      if (
        !isEmailPurgeEligible({
          retentionUntil: row.retentionUntil,
          legalHold: row.legalHold,
          purgedAt: row.purgedAt,
          at: input.at,
        })
      ) {
        continue;
      }

      for (const attachment of row.attachments) {
        if (attachment.purgedAt) continue;
        for (const [bucket, key] of [
          [quarantineBucket, attachment.quarantineKey],
          [acceptedBucket, attachment.storageKey],
        ] as const) {
          if (!key) continue;
          assertInboundAttachmentKeyAccess({
            organizationId: row.organizationId,
            key,
          });
          try {
            await this.storage.deleteObject({ bucket, key });
          } catch {
            // Idempotent: missing object is acceptable on retry.
          }
        }
        await this.prisma.inboundEmailAttachment.update({
          where: { id: attachment.id },
          data: {
            purgedAt: input.at,
            quarantineKey: null,
            storageKey: null,
            contentSha256: null,
          },
        });
      }

      await this.prisma.inboundEmailMessage.update({
        where: { id: row.id },
        data: {
          purgedAt: input.at,
          subject: "[purged]",
          fromAddress: "[purged]",
          metadata: {
            purged: true,
            purgedAt: input.at.toISOString(),
            priorRoute: row.route,
          },
        },
      });
      await this.prisma.auditEvent.create({
        data: {
          organizationId: row.organizationId,
          action: "email.inbound.purged",
          entityType: "inbound_email_message",
          entityId: row.id,
          metadata: {
            attachmentCount: row.attachments.length,
            route: row.route,
          },
        },
      });
      purged += 1;
    }
    return purged;
  }

  private async purgeOutbound(input: {
    at: Date;
    limit: number;
    organizationId?: string | null;
  }): Promise<number> {
    const rows = await this.prisma.outboundEmailMessage.findMany({
      where: {
        purgedAt: null,
        legalHold: false,
        retentionUntil: { lt: input.at },
        ...(input.organizationId === undefined
          ? {}
          : input.organizationId === null
            ? { organizationId: null }
            : { organizationId: input.organizationId }),
      },
      orderBy: { retentionUntil: "asc" },
      take: input.limit,
      include: { deliveryEvents: true },
    });

    let purged = 0;
    for (const row of rows) {
      if (
        !isEmailPurgeEligible({
          retentionUntil: row.retentionUntil,
          legalHold: row.legalHold,
          purgedAt: row.purgedAt,
          at: input.at,
        })
      ) {
        continue;
      }

      for (const event of row.deliveryEvents) {
        await this.prisma.emailDeliveryEvent.update({
          where: { id: event.id },
          data: { payloadRedacted: { purged: true } },
        });
      }

      await this.prisma.outboundEmailMessage.update({
        where: { id: row.id },
        data: {
          purgedAt: input.at,
          subject: "[purged]",
          toAddressNormalized: "[purged]",
        },
      });
      await this.prisma.auditEvent.create({
        data: {
          organizationId: row.organizationId,
          action: "email.outbound.purged",
          entityType: "outbound_email_message",
          entityId: row.id,
          metadata: {
            templateKey: row.templateKey,
            eventCount: row.deliveryEvents.length,
          },
        },
      });
      purged += 1;
    }
    return purged;
  }
}
