import { BullModule } from "@nestjs/bullmq";
import { Module } from "@nestjs/common";
import { ConfigService } from "@nestjs/config";
import { EMAIL_QUEUE_NAME } from "@opero/email";
import type { WorkerEnv } from "../config/env";
import { loadDatabaseModule } from "../database/load-database";
import { BillingQueueProcessor } from "./billing-queue.processor";
import { BILLING_QUEUE_NAME, PRISMA_CLIENT } from "./billing.constants";
import { BillingScheduler } from "./billing.scheduler";

@Module({
  imports: [
    BullModule.registerQueue({ name: BILLING_QUEUE_NAME }),
    BullModule.registerQueue({ name: EMAIL_QUEUE_NAME }),
  ],
  providers: [
    {
      provide: PRISMA_CLIENT,
      inject: [ConfigService],
      useFactory: async (config: ConfigService<WorkerEnv, true>) => {
        const { createPrismaClient } = await loadDatabaseModule();
        return createPrismaClient(config.get("DATABASE_URL", { infer: true }));
      },
    },
    BillingQueueProcessor,
    BillingScheduler,
  ],
})
export class BillingWorkerModule {}
