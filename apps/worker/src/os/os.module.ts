import { BullModule } from "@nestjs/bullmq";
import { Module } from "@nestjs/common";
import { ConfigService } from "@nestjs/config";
import type { WorkerEnv } from "../config/env";
import { loadDatabaseModule } from "../database/load-database";
import { OsMonitoringScheduler } from "./os-monitoring.scheduler";
import { OsQueueProcessor } from "./os-queue.processor";
import { OS_QUEUE_NAME, PRISMA_CLIENT } from "./os.constants";

@Module({
  imports: [BullModule.registerQueue({ name: OS_QUEUE_NAME })],
  providers: [
    {
      provide: PRISMA_CLIENT,
      inject: [ConfigService],
      useFactory: async (config: ConfigService<WorkerEnv, true>) => {
        const { createPrismaClient } = await loadDatabaseModule();
        return createPrismaClient(config.get("DATABASE_URL", { infer: true }));
      },
    },
    OsQueueProcessor,
    OsMonitoringScheduler,
  ],
})
export class OsWorkerModule {}
