import { Module } from "@nestjs/common";
import { AuthModule } from "../auth/auth.module";
import { BillingModule } from "../billing/billing.module";
import { OsController } from "./os.controller";
import { OsService } from "./os.service";

@Module({
  imports: [AuthModule, BillingModule],
  controllers: [OsController],
  providers: [OsService],
  exports: [OsService],
})
export class OsModule {}
