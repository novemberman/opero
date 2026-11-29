import { Processor, WorkerHost } from "@nestjs/bullmq";
import { Inject, Logger } from "@nestjs/common";
import type { PrismaClient } from "@opero/database";
import type { Job } from "bullmq";
import {
  OS_MONITORING_PULSE_JOB,
  OS_MONITORING_SWEEP_JOB,
  OS_QUEUE_NAME,
  PRISMA_CLIENT,
} from "./os.constants";
import {
  listOrganizationsDueForScheduledPulse,
  runMonitoringPulseForOrganization,
} from "./run-monitoring-pulse";

type PulseJobData = {
  organizationId: string;
  reason?: "scheduled" | "manual" | "status_refresh";
  requestedByUserId?: string;
};

@Processor(OS_QUEUE_NAME)
export class OsQueueProcessor extends WorkerHost {
  private readonly logger = new Logger(OsQueueProcessor.name);

  constructor(@Inject(PRISMA_CLIENT) private readonly prisma: PrismaClient) {
    super();
  }

  override async process(job: Job): Promise<unknown> {
    if (job.name === OS_MONITORING_SWEEP_JOB) {
      const due = await listOrganizationsDueForScheduledPulse(this.prisma);
      this.logger.log(`OS monitoring sweep: ${due.length} organization(s) due`);
      const results = [];
      for (const organizationId of due) {
        const result = await runMonitoringPulseForOrganization(this.prisma, {
          organizationId,
          reason: "scheduled",
        });
        results.push({ organizationId, ...result });
      }
      return { due: due.length, results };
    }

    if (job.name === OS_MONITORING_PULSE_JOB) {
      const data = job.data as PulseJobData;
      if (!data?.organizationId) {
        throw new Error("os.monitoring.pulse requires organizationId");
      }
      return runMonitoringPulseForOrganization(this.prisma, {
        organizationId: data.organizationId,
        reason: data.reason ?? "scheduled",
        requestedByUserId: data.requestedByUserId,
      });
    }

    throw new Error(`Unsupported OS job: ${job.name}`);
  }
}
