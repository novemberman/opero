import { Processor, WorkerHost } from "@nestjs/bullmq";
import { Inject, Logger } from "@nestjs/common";
import type { PrismaClient } from "@opero/database";
import type { Job } from "bullmq";
import { EMAIL_PORT, EMAIL_QUEUE_NAME, EMAIL_SEND_JOB, PRISMA_CLIENT } from "./email.constants";

type EmailJobData = {
  outboundEmailId: string;
  organizationId: string | null;
  to: string;
  subject: string;
  text: string;
  html?: string;
  idempotencyKey: string;
  templateKey: string | null;
};

type EmailPortLike = {
  send(message: {
    to: string;
    subject: string;
    text: string;
    html?: string;
    idempotencyKey?: string;
  }): Promise<{ providerMessageId?: string } | void>;
};

@Processor(EMAIL_QUEUE_NAME)
export class EmailSendProcessor extends WorkerHost {
  private readonly logger = new Logger(EmailSendProcessor.name);

  constructor(
    @Inject(PRISMA_CLIENT) private readonly prisma: PrismaClient,
    @Inject(EMAIL_PORT) private readonly email: EmailPortLike,
  ) {
    super();
  }

  async process(job: Job<EmailJobData>): Promise<void> {
    if (job.name !== EMAIL_SEND_JOB) {
      return;
    }
    const data = job.data;
    if (!data?.outboundEmailId || !data.idempotencyKey) {
      throw new Error("Invalid email job payload");
    }

    const row = await this.prisma.outboundEmailMessage.findFirst({
      where: {
        id: data.outboundEmailId,
        ...(data.organizationId ? { organizationId: data.organizationId } : {}),
      },
    });
    if (!row) {
      throw new Error("Outbound email row not found");
    }
    if (row.status === "SENT" || row.status === "DELIVERED" || row.status === "SUPPRESSED") {
      return;
    }

    await this.prisma.outboundEmailMessage.update({
      where: { id: row.id },
      data: { status: "SENDING", attemptCount: { increment: 1 } },
    });

    try {
      const sendResult = await this.email.send({
        to: data.to,
        subject: data.subject,
        text: data.text,
        html: data.html,
        idempotencyKey: data.idempotencyKey,
      });
      const providerMessageId =
        (sendResult && typeof sendResult === "object"
          ? sendResult.providerMessageId
          : undefined) ??
        row.providerMessageId ??
        `pending:${row.idempotencyKey.slice(0, 24)}`;
      await this.prisma.outboundEmailMessage.update({
        where: { id: row.id },
        data: {
          status: "SENT",
          sentAt: new Date(),
          lastErrorCode: null,
          providerMessageId,
        },
      });
      await this.prisma.auditEvent.create({
        data: {
          organizationId: row.organizationId,
          action: "email.outbound.sent",
          entityType: "outbound_email_message",
          entityId: row.id,
          metadata: { templateKey: row.templateKey },
        },
      });
    } catch (error) {
      const code =
        error && typeof error === "object" && "code" in error
          ? String((error as { code: unknown }).code)
          : "SEND_FAILED";
      await this.prisma.outboundEmailMessage.update({
        where: { id: row.id },
        data: { status: "FAILED", lastErrorCode: code.slice(0, 64) },
      });
      this.logger.warn(`Outbound email send failed id=${row.id} code=${code}`);
      throw error;
    }
  }
}
