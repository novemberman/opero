import { createHash, randomUUID } from "node:crypto";
import { Processor, WorkerHost } from "@nestjs/bullmq";
import { Inject, Logger } from "@nestjs/common";
import type { PrismaClient } from "@opero/database";
import {
  EMAIL_INBOUND_HYDRATE_JOB,
  EMAIL_QUEUE_NAME,
  assertInboundAttachmentKeyAccess,
  buildInboundAttachmentAcceptedKey,
  buildInboundAttachmentQuarantineKey,
  isAllowedInboundAttachment,
  sanitizeAttachmentFilename,
  type InboundAttachmentSource,
} from "@opero/email";
import type { MalwareScannerPort, ObjectStoragePort } from "@opero/object-storage";
import type { Job } from "bullmq";
import {
  EMAIL_ATTACHMENT_SOURCE,
  EMAIL_MALWARE_SCANNER,
  EMAIL_OBJECT_STORAGE,
  PRISMA_CLIENT,
} from "./email.constants";

type HydrateJobData = {
  inboundEmailId: string;
  organizationId: string | null;
  providerEmailId: string;
};

@Processor(EMAIL_QUEUE_NAME)
export class EmailInboundHydrateProcessor extends WorkerHost {
  private readonly logger = new Logger(EmailInboundHydrateProcessor.name);

  constructor(
    @Inject(PRISMA_CLIENT) private readonly prisma: PrismaClient,
    @Inject(EMAIL_OBJECT_STORAGE) private readonly storage: ObjectStoragePort,
    @Inject(EMAIL_MALWARE_SCANNER) private readonly scanner: MalwareScannerPort,
    @Inject(EMAIL_ATTACHMENT_SOURCE) private readonly attachments: InboundAttachmentSource,
  ) {
    super();
  }

  async process(job: Job<HydrateJobData>): Promise<void> {
    if (job.name !== EMAIL_INBOUND_HYDRATE_JOB) {
      return;
    }
    const data = job.data;
    if (!data?.inboundEmailId || !data.providerEmailId) {
      throw new Error("Invalid inbound hydrate job payload");
    }

    const inbound = await this.prisma.inboundEmailMessage.findFirst({
      where: {
        id: data.inboundEmailId,
        ...(data.organizationId ? { organizationId: data.organizationId } : { organizationId: null }),
      },
      include: { attachments: true },
    });
    if (!inbound) {
      throw new Error("Inbound email not found for hydrate context");
    }
    if (inbound.purgedAt) {
      return;
    }
    if (["CLEAN", "INFECTED", "SKIPPED"].includes(inbound.scanStatus)) {
      return;
    }

    if (!inbound.hasAttachments) {
      await this.prisma.inboundEmailMessage.update({
        where: { id: inbound.id },
        data: { scanStatus: "SKIPPED" },
      });
      return;
    }

    const listed = await this.attachments.listAttachments(data.providerEmailId);
    const quarantineBucket = process.env.S3_QUARANTINE_BUCKET ?? "opero-quarantine";
    const acceptedBucket = process.env.S3_DOCUMENTS_BUCKET ?? "opero-documents";

    let infected = false;
    let cleanCount = 0;
    let rejectedCount = 0;

    for (const item of listed) {
      const safeFilename = sanitizeAttachmentFilename(item.filename || "attachment.bin");
      const providerAttachmentId = item.id || null;
      const existing = providerAttachmentId
        ? inbound.attachments.find((a) => a.providerAttachmentId === providerAttachmentId)
        : undefined;
      if (existing && ["CLEAN", "INFECTED", "SKIPPED"].includes(existing.scanStatus)) {
        if (existing.scanStatus === "INFECTED") infected = true;
        if (existing.scanStatus === "CLEAN") cleanCount += 1;
        if (existing.scanStatus === "SKIPPED") rejectedCount += 1;
        continue;
      }

      const allow = isAllowedInboundAttachment({
        contentType: item.contentType,
        sizeBytes: item.sizeBytes,
      });
      if (!allow.allowed) {
        rejectedCount += 1;
        await this.upsertAttachment({
          inboundEmailId: inbound.id,
          providerAttachmentId,
          safeFilename,
          contentType: item.contentType,
          sizeBytes: item.sizeBytes,
          scanStatus: "SKIPPED",
          rejectionReason: allow.reason ?? "ATTACHMENT_DENIED",
        });
        continue;
      }

      if (!item.downloadUrl) {
        rejectedCount += 1;
        await this.upsertAttachment({
          inboundEmailId: inbound.id,
          providerAttachmentId,
          safeFilename,
          contentType: item.contentType,
          sizeBytes: item.sizeBytes,
          scanStatus: "ERROR",
          rejectionReason: "MISSING_DOWNLOAD_URL",
        });
        continue;
      }

      const attachmentId = existing?.id ?? randomUUID();
      const quarantineKey = buildInboundAttachmentQuarantineKey({
        organizationId: inbound.organizationId,
        inboundEmailId: inbound.id,
        attachmentId,
        filename: safeFilename,
      });
      assertInboundAttachmentKeyAccess({
        organizationId: inbound.organizationId,
        key: quarantineKey,
      });

      const buffer = await this.attachments.downloadAttachment(item.downloadUrl);
      const contentSha256 = createHash("sha256").update(buffer).digest("hex");

      await this.storage.putObject({
        bucket: quarantineBucket,
        key: quarantineKey,
        body: buffer,
        contentType: item.contentType,
        overwrite: true,
        contentSha256Hex: contentSha256,
      });

      const scan = await this.scanner.scan(buffer);
      if (scan.verdict === "UNAVAILABLE" || scan.verdict === "ERROR") {
        await this.prisma.inboundEmailMessage.update({
          where: { id: inbound.id },
          data: { scanStatus: "ERROR" },
        });
        await this.upsertAttachment({
          id: attachmentId,
          inboundEmailId: inbound.id,
          providerAttachmentId,
          safeFilename,
          contentType: item.contentType,
          sizeBytes: buffer.byteLength,
          contentSha256,
          quarantineKey,
          scanStatus: "ERROR",
          rejectionReason: "SCANNER_UNAVAILABLE",
        });
        await this.prisma.auditEvent.create({
          data: {
            organizationId: inbound.organizationId,
            action: "email.inbound.scan_unavailable",
            entityType: "inbound_email_message",
            entityId: inbound.id,
            metadata: { attachmentId, verdict: scan.verdict },
          },
        });
        throw new Error(`Inbound attachment scanner fail-closed: ${scan.verdict}`);
      }

      if (scan.verdict === "INFECTED") {
        infected = true;
        await this.upsertAttachment({
          id: attachmentId,
          inboundEmailId: inbound.id,
          providerAttachmentId,
          safeFilename,
          contentType: item.contentType,
          sizeBytes: buffer.byteLength,
          contentSha256,
          quarantineKey,
          scanStatus: "INFECTED",
          scanSignature: scan.signature ?? "infected",
          rejectionReason: "MALWARE",
        });
        await this.prisma.auditEvent.create({
          data: {
            organizationId: inbound.organizationId,
            action: "email.inbound.attachment_infected",
            entityType: "inbound_email_attachment",
            entityId: attachmentId,
            metadata: {
              inboundEmailId: inbound.id,
              safeFilename,
              signature: scan.signature ?? null,
            },
          },
        });
        continue;
      }

      const acceptedKey = buildInboundAttachmentAcceptedKey({
        organizationId: inbound.organizationId,
        inboundEmailId: inbound.id,
        attachmentId,
        filename: safeFilename,
      });
      assertInboundAttachmentKeyAccess({
        organizationId: inbound.organizationId,
        key: acceptedKey,
      });
      await this.storage.copyObject({
        sourceBucket: quarantineBucket,
        sourceKey: quarantineKey,
        destinationBucket: acceptedBucket,
        destinationKey: acceptedKey,
      });
      await this.storage.deleteObject({ bucket: quarantineBucket, key: quarantineKey });

      cleanCount += 1;
      await this.upsertAttachment({
        id: attachmentId,
        inboundEmailId: inbound.id,
        providerAttachmentId,
        safeFilename,
        contentType: item.contentType,
        sizeBytes: buffer.byteLength,
        contentSha256,
        quarantineKey: null,
        storageKey: acceptedKey,
        scanStatus: "CLEAN",
      });
      await this.prisma.auditEvent.create({
        data: {
          organizationId: inbound.organizationId,
          action: "email.inbound.attachment_clean",
          entityType: "inbound_email_attachment",
          entityId: attachmentId,
          metadata: {
            inboundEmailId: inbound.id,
            safeFilename,
            sizeBytes: buffer.byteLength,
          },
        },
      });
    }

    const finalStatus = infected
      ? "INFECTED"
      : cleanCount > 0
        ? "CLEAN"
        : "SKIPPED";

    await this.prisma.inboundEmailMessage.update({
      where: { id: inbound.id },
      data: {
        scanStatus: finalStatus,
        attachmentCount: listed.length,
        metadata: {
          ...(typeof inbound.metadata === "object" &&
          inbound.metadata &&
          !Array.isArray(inbound.metadata)
            ? (inbound.metadata as Record<string, unknown>)
            : {}),
          hydration: {
            cleanCount,
            rejectedCount,
            infected,
            listedCount: listed.length,
          },
        },
      },
    });

    this.logger.log(
      `Inbound hydrate complete id=${inbound.id} status=${finalStatus} clean=${cleanCount} rejected=${rejectedCount}`,
    );
  }

  private async upsertAttachment(input: {
    id?: string;
    inboundEmailId: string;
    providerAttachmentId: string | null;
    safeFilename: string;
    contentType: string;
    sizeBytes: number;
    contentSha256?: string | null;
    quarantineKey?: string | null;
    storageKey?: string | null;
    scanStatus: "PENDING" | "CLEAN" | "INFECTED" | "SKIPPED" | "ERROR";
    scanSignature?: string | null;
    rejectionReason?: string | null;
  }): Promise<void> {
    if (input.providerAttachmentId) {
      const existing = await this.prisma.inboundEmailAttachment.findFirst({
        where: {
          inboundEmailId: input.inboundEmailId,
          providerAttachmentId: input.providerAttachmentId,
        },
      });
      if (existing) {
        await this.prisma.inboundEmailAttachment.update({
          where: { id: existing.id },
          data: {
            safeFilename: input.safeFilename,
            contentType: input.contentType,
            sizeBytes: input.sizeBytes,
            contentSha256: input.contentSha256 ?? null,
            quarantineKey: input.quarantineKey ?? null,
            storageKey: input.storageKey ?? null,
            scanStatus: input.scanStatus,
            scanSignature: input.scanSignature ?? null,
            rejectionReason: input.rejectionReason ?? null,
          },
        });
        return;
      }
    }
    await this.prisma.inboundEmailAttachment.create({
      data: {
        id: input.id,
        inboundEmailId: input.inboundEmailId,
        providerAttachmentId: input.providerAttachmentId,
        safeFilename: input.safeFilename,
        contentType: input.contentType,
        sizeBytes: input.sizeBytes,
        contentSha256: input.contentSha256 ?? null,
        quarantineKey: input.quarantineKey ?? null,
        storageKey: input.storageKey ?? null,
        scanStatus: input.scanStatus,
        scanSignature: input.scanSignature ?? null,
        rejectionReason: input.rejectionReason ?? null,
      },
    });
  }
}
