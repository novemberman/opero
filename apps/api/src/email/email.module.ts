import { BullModule } from "@nestjs/bullmq";
import { Module } from "@nestjs/common";
import { EMAIL_QUEUE_NAME } from "./email.constants";
import { EmailWebhooksController } from "./email-webhooks.controller";
import { InboundEmailService } from "./inbound-email.service";
import { OutboundEmailService } from "./outbound-email.service";

@Module({
  imports: [BullModule.registerQueue({ name: EMAIL_QUEUE_NAME })],
  controllers: [EmailWebhooksController],
  providers: [OutboundEmailService, InboundEmailService],
  exports: [OutboundEmailService, InboundEmailService, BullModule],
})
export class EmailModule {}
