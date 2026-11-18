import {
  BadRequestException,
  Controller,
  Headers,
  HttpCode,
  Inject,
  Post,
  Req,
  UnauthorizedException,
} from "@nestjs/common";
import { ConfigService } from "@nestjs/config";
import type { PrismaClient } from "@opero/database";
import {
  mapResendEventToOutboundStatus,
  suppressionReasonFromProviderEvent,
  verifyResendWebhook,
} from "@opero/email";
import type { Request } from "express";
import type { ApiEnv } from "../config/env";
import { PRISMA_CLIENT } from "../database/database.constants";
import { InboundEmailService } from "./inbound-email.service";

type RawBodyRequest = Request & { rawBody?: Buffer };

@Controller("email/webhooks")
export class EmailWebhooksController {
  constructor(
    private readonly config: ConfigService<ApiEnv, true>,
    @Inject(PRISMA_CLIENT) private readonly prisma: PrismaClient,
    private readonly inbound: InboundEmailService,
  ) {}

  /**
   * Resend → Opero webhook (Svix-signed). Handles outbound delivery events and inbound receive.
   * Requires raw body for signature verification.
   */
  @Post("resend")
  @HttpCode(200)
  async handleResend(
    @Req() req: RawBodyRequest,
    @Headers("svix-id") svixId?: string,
    @Headers("svix-timestamp") svixTimestamp?: string,
    @Headers("svix-signature") svixSignature?: string,
  ) {
    const secret = this.config.get("RESEND_WEBHOOK_SECRET", { infer: true })?.trim() ?? "";
    if (!secret) {
      throw new UnauthorizedException({
        code: "RESEND_WEBHOOK_NOT_CONFIGURED",
        message: "Resend webhook secret is not configured",
      });
    }

    const payload =
      req.rawBody?.toString("utf8") ??
      (typeof req.body === "string" ? req.body : JSON.stringify(req.body ?? {}));

    let event;
    try {
      event = verifyResendWebhook({
        payload,
        headers: {
          id: svixId ?? "",
          timestamp: svixTimestamp ?? "",
          signature: svixSignature ?? "",
        },
        webhookSecret: secret,
      });
    } catch {
      throw new BadRequestException({
        code: "RESEND_WEBHOOK_INVALID",
        message: "Invalid Resend webhook signature or payload",
      });
    }

    if (event.type === "email.received") {
      const result = await this.inbound.ingestReceivedEvent({
        event,
        providerEventId: svixId ?? `unknown:${Date.now()}`,
      });
      return { ok: true, inboundEmailId: result.inboundEmailId, deduped: result.deduped };
    }

    await this.applyOutboundDeliveryEvent({
      eventType: event.type,
      providerEventId: svixId ?? null,
      data: (event.data ?? {}) as Record<string, unknown>,
    });

    return { ok: true };
  }

  private async applyOutboundDeliveryEvent(input: {
    eventType: string;
    providerEventId: string | null;
    data: Record<string, unknown>;
  }): Promise<void> {
    if (input.providerEventId) {
      const existing = await this.prisma.emailDeliveryEvent.findUnique({
        where: { providerEventId: input.providerEventId },
      });
      if (existing) {
        return;
      }
    }

    const providerMessageId = String(
      input.data.email_id ?? input.data.id ?? input.data.emailId ?? "",
    );
    if (!providerMessageId) {
      return;
    }

    const outbound = await this.prisma.outboundEmailMessage.findFirst({
      where: { providerMessageId },
    });
    if (!outbound) {
      return;
    }

    const status = mapResendEventToOutboundStatus(input.eventType);
    const suppressionReason = suppressionReasonFromProviderEvent(input.eventType);

    await this.prisma.emailDeliveryEvent.create({
      data: {
        outboundEmailId: outbound.id,
        providerEventId: input.providerEventId,
        eventType: input.eventType,
        payloadRedacted: {
          eventType: input.eventType,
          providerMessageId,
        },
      },
    });
    if (status) {
      await this.prisma.outboundEmailMessage.update({
        where: { id: outbound.id },
        data: { status },
      });
    }
    if (suppressionReason) {
      await this.prisma.emailSuppression.upsert({
        where: { emailNormalized: outbound.toAddressNormalized },
        create: {
          emailNormalized: outbound.toAddressNormalized,
          reason: suppressionReason,
          sourceEventId: input.providerEventId,
        },
        update: {
          reason: suppressionReason,
          sourceEventId: input.providerEventId,
        },
      });
    }
  }
}
