import { InjectQueue, Processor, WorkerHost } from "@nestjs/bullmq";
import { Inject, Logger } from "@nestjs/common";
import { ConfigService } from "@nestjs/config";
import type { PrismaClient } from "@opero/database";
import { EMAIL_QUEUE_NAME } from "@opero/email";
import type { Job, Queue } from "bullmq";
import type { WorkerEnv } from "../config/env";
import {
  BILLING_QUEUE_NAME,
  BILLING_SUBSCRIPTION_LIFECYCLE_SWEEP_JOB,
  BILLING_SUBSCRIPTION_RENEWAL_REMINDER_SWEEP_JOB,
  PRISMA_CLIENT,
} from "./billing.constants";
import { runRenewalReminderSweep } from "./run-renewal-reminders";
import {
  listSubscriptionsNeedingLifecycleRefresh,
  refreshSubscriptionLifecycle,
} from "./run-subscription-lifecycle";

@Processor(BILLING_QUEUE_NAME)
export class BillingQueueProcessor extends WorkerHost {
  private readonly logger = new Logger(BillingQueueProcessor.name);

  constructor(
    @Inject(PRISMA_CLIENT) private readonly prisma: PrismaClient,
    @InjectQueue(EMAIL_QUEUE_NAME) private readonly emailQueue: Queue,
    private readonly config: ConfigService<WorkerEnv, true>,
  ) {
    super();
  }

  override async process(job: Job): Promise<unknown> {
    if (job.name === BILLING_SUBSCRIPTION_LIFECYCLE_SWEEP_JOB) {
      const due = await listSubscriptionsNeedingLifecycleRefresh(this.prisma);
      this.logger.log(`Subscription lifecycle sweep: ${due.length} candidate(s)`);
      const changed = [];
      for (const row of due) {
        const result = await refreshSubscriptionLifecycle(this.prisma, {
          organizationId: row.organizationId,
          subscriptionId: row.id,
        });
        if (result) changed.push(result);
      }
      return { candidates: due.length, changed: changed.length, results: changed };
    }

    if (job.name === BILLING_SUBSCRIPTION_RENEWAL_REMINDER_SWEEP_JOB) {
      const fromAddress =
        this.config.get("MAIL_FROM_ADDRESS", { infer: true })?.trim() ||
        "Opero <notifications@opero.africa>";
      const appOrigin =
        this.config.get("APP_ORIGIN", { infer: true })?.replace(/\/$/, "") ||
        "https://opero.africa";
      const retentionDays = this.config.get("EMAIL_RETENTION_DAYS", { infer: true }) ?? 90;
      const result = await runRenewalReminderSweep(this.prisma, this.emailQueue, {
        fromAddress,
        appOrigin,
        retentionDays,
      });
      this.logger.log(
        `Renewal reminder sweep: due=${result.due} emailed=${result.emailed} deduped=${result.deduped}`,
      );
      return result;
    }

    throw new Error(`Unsupported billing job: ${job.name}`);
  }
}
