import { InjectQueue } from "@nestjs/bullmq";
import { Injectable, Logger, OnModuleInit } from "@nestjs/common";
import type { Queue } from "bullmq";
import { OS_MONITORING_SWEEP_JOB, OS_QUEUE_NAME } from "./os.constants";

/**
 * Registers a repeating sweep that enqueues per-org monitoring pulses under quota.
 * Interval: every hour (Starter 1/day still respects daily quota inside the job).
 */
@Injectable()
export class OsMonitoringScheduler implements OnModuleInit {
  private readonly logger = new Logger(OsMonitoringScheduler.name);

  constructor(@InjectQueue(OS_QUEUE_NAME) private readonly osQueue: Queue) {}

  async onModuleInit(): Promise<void> {
    await this.osQueue.upsertJobScheduler(
      "os-monitoring-hourly-sweep",
      { every: 60 * 60 * 1000 },
      {
        name: OS_MONITORING_SWEEP_JOB,
        data: {},
        opts: {
          removeOnComplete: 20,
          removeOnFail: 50,
        },
      },
    );
    this.logger.log("Registered OS monitoring hourly sweep scheduler");
  }
}
