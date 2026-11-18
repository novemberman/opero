import { InjectQueue } from "@nestjs/bullmq";
import { Injectable, Logger, OnModuleInit } from "@nestjs/common";
import { ConfigService } from "@nestjs/config";
import { EMAIL_PURGE_JOB, EMAIL_QUEUE_NAME } from "@opero/email";
import type { Queue } from "bullmq";
import type { WorkerEnv } from "../config/env";

/**
 * Registers a repeatable purge job when EMAIL_PURGE_ENABLED=true.
 * Idempotent across worker restarts (stable scheduler id).
 */
@Injectable()
export class EmailPurgeScheduler implements OnModuleInit {
  private readonly logger = new Logger(EmailPurgeScheduler.name);

  constructor(
    private readonly config: ConfigService<WorkerEnv, true>,
    @InjectQueue(EMAIL_QUEUE_NAME) private readonly emailQueue: Queue,
  ) {}

  async onModuleInit(): Promise<void> {
    if (!this.config.get("EMAIL_PURGE_ENABLED", { infer: true })) {
      this.logger.log("Email purge scheduler idle (EMAIL_PURGE_ENABLED=false)");
      return;
    }
    const everyMs = this.config.get("EMAIL_PURGE_INTERVAL_MS", { infer: true });
    await this.emailQueue.upsertJobScheduler(
      "email.purge.scheduler",
      { every: everyMs },
      {
        name: EMAIL_PURGE_JOB,
        data: { requestedAt: new Date().toISOString() },
        opts: {
          removeOnComplete: 100,
          removeOnFail: 500,
        },
      },
    );
    this.logger.log(`Email purge scheduler registered everyMs=${everyMs}`);
  }
}
