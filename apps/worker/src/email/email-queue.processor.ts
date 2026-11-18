import { Processor, WorkerHost } from "@nestjs/bullmq";
import { Logger } from "@nestjs/common";
import {
  EMAIL_INBOUND_HYDRATE_JOB,
  EMAIL_PURGE_JOB,
  EMAIL_QUEUE_NAME,
  EMAIL_SEND_JOB,
} from "@opero/email";
import type { Job } from "bullmq";
import { EmailInboundHydrateProcessor } from "./email-inbound-hydrate.processor";
import { EmailPurgeProcessor } from "./email-purge.processor";
import { EmailSendProcessor } from "./email-send.processor";

/**
 * Single BullMQ worker for the email queue.
 *
 * Nest registers one Worker per @Processor(queueName). Multiple @Processor
 * classes on the same queue race and can ACK foreign jobs via early return —
 * which silently drops email.send / hydrate / purge work. Route here instead.
 */
@Processor(EMAIL_QUEUE_NAME)
export class EmailQueueProcessor extends WorkerHost {
  private readonly logger = new Logger(EmailQueueProcessor.name);

  constructor(
    private readonly send: EmailSendProcessor,
    private readonly hydrate: EmailInboundHydrateProcessor,
    private readonly purge: EmailPurgeProcessor,
  ) {
    super();
  }

  async process(job: Job): Promise<unknown> {
    switch (job.name) {
      case EMAIL_SEND_JOB:
        return this.send.process(job as never);
      case EMAIL_INBOUND_HYDRATE_JOB:
        return this.hydrate.process(job as never);
      case EMAIL_PURGE_JOB:
        return this.purge.process(job as never);
      default:
        this.logger.warn(`Ignoring unknown email job name=${job.name} id=${job.id}`);
        return undefined;
    }
  }
}
