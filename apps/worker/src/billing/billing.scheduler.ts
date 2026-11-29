import { InjectQueue } from "@nestjs/bullmq";
import { Injectable, Logger, OnModuleInit } from "@nestjs/common";
import type { Queue } from "bullmq";
import {
  BILLING_QUEUE_NAME,
  BILLING_SUBSCRIPTION_LIFECYCLE_SWEEP_JOB,
  BILLING_SUBSCRIPTION_RENEWAL_REMINDER_SWEEP_JOB,
} from "./billing.constants";

@Injectable()
export class BillingScheduler implements OnModuleInit {
  private readonly logger = new Logger(BillingScheduler.name);

  constructor(@InjectQueue(BILLING_QUEUE_NAME) private readonly billingQueue: Queue) {}

  async onModuleInit(): Promise<void> {
    await this.billingQueue.upsertJobScheduler(
      "billing-subscription-lifecycle-hourly",
      { every: 60 * 60 * 1000 },
      {
        name: BILLING_SUBSCRIPTION_LIFECYCLE_SWEEP_JOB,
        data: {},
        opts: { removeOnComplete: 20, removeOnFail: 50 },
      },
    );
    await this.billingQueue.upsertJobScheduler(
      "billing-subscription-renewal-reminder-daily",
      { every: 24 * 60 * 60 * 1000 },
      {
        name: BILLING_SUBSCRIPTION_RENEWAL_REMINDER_SWEEP_JOB,
        data: {},
        opts: { removeOnComplete: 20, removeOnFail: 50 },
      },
    );
    this.logger.log("Registered billing subscription lifecycle + renewal reminder schedulers");
  }
}
