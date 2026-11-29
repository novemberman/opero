import { Module } from "@nestjs/common";
import { AuthModule } from "../auth/auth.module";
import { BillingModule } from "../billing/billing.module";
import { OsAlertsService } from "./os-alerts.service";
import { OsApprovalsService } from "./os-approvals.service";
import { OsEntitiesService } from "./os-entities.service";
import { OsInboxService } from "./os-inbox.service";
import { OsController } from "./os.controller";
import { OsService } from "./os.service";

@Module({
  imports: [AuthModule, BillingModule],
  controllers: [OsController],
  providers: [
    OsService,
    OsApprovalsService,
    OsAlertsService,
    OsInboxService,
    OsEntitiesService,
  ],
  exports: [OsService, OsApprovalsService, OsAlertsService, OsInboxService, OsEntitiesService],
})
export class OsModule {}
