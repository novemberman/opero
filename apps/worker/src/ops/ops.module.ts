import { Module } from "@nestjs/common";
import { OpsHeartbeatService } from "./ops-heartbeat.service";

@Module({
  providers: [OpsHeartbeatService],
})
export class OpsModule {}
