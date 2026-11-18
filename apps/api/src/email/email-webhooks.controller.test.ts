import { beforeEach, describe, expect, it, vi } from "vitest";
import { BadRequestException, UnauthorizedException } from "@nestjs/common";
import { EmailWebhooksController } from "./email-webhooks.controller";

const verifyResendWebhook = vi.hoisted(() => vi.fn());

vi.mock("@opero/email", async () => {
  const actual = await vi.importActual<typeof import("@opero/email")>("@opero/email");
  return {
    ...actual,
    verifyResendWebhook,
  };
});

describe("EmailWebhooksController", () => {
  const ingestReceivedEvent = vi.fn();
  const deliveryFindUnique = vi.fn();
  const deliveryCreate = vi.fn();
  const outboundFindFirst = vi.fn();
  const outboundUpdate = vi.fn();
  const suppressionUpsert = vi.fn();
  let configSecret = "whsec_test";

  beforeEach(() => {
    vi.clearAllMocks();
    configSecret = "whsec_test";
    verifyResendWebhook.mockReturnValue({
      type: "email.delivered",
      data: { email_id: "prov_1" },
    });
    ingestReceivedEvent.mockResolvedValue({
      inboundEmailId: "inb_1",
      deduped: false,
      route: "OPERATIONS",
    });
    deliveryFindUnique.mockResolvedValue(null);
    deliveryCreate.mockResolvedValue({});
    outboundFindFirst.mockResolvedValue({
      id: "out_1",
      toAddressNormalized: "owner@example.com",
    });
    outboundUpdate.mockResolvedValue({});
    suppressionUpsert.mockResolvedValue({});
  });

  function controller() {
    return new EmailWebhooksController(
      { get: () => configSecret } as never,
      {
        emailDeliveryEvent: { findUnique: deliveryFindUnique, create: deliveryCreate },
        outboundEmailMessage: { findFirst: outboundFindFirst, update: outboundUpdate },
        emailSuppression: { upsert: suppressionUpsert },
      } as never,
      { ingestReceivedEvent } as never,
    );
  }

  it("rejects when webhook secret is missing", async () => {
    configSecret = "";
    await expect(
      controller().handleResend({ rawBody: Buffer.from("{}") } as never),
    ).rejects.toBeInstanceOf(UnauthorizedException);
  });

  it("rejects invalid signatures", async () => {
    verifyResendWebhook.mockImplementation(() => {
      throw new Error("Invalid Svix webhook signature");
    });
    await expect(
      controller().handleResend(
        { rawBody: Buffer.from("{}") } as never,
        "msg_1",
        "1",
        "v1,forged",
      ),
    ).rejects.toBeInstanceOf(BadRequestException);
  });

  it("routes email.received to inbound ingest", async () => {
    verifyResendWebhook.mockReturnValue({
      type: "email.received",
      data: { email_id: "email_abc", to: ["operations@opero.africa"] },
    });
    const result = await controller().handleResend(
      { rawBody: Buffer.from("{}") } as never,
      "msg_inb",
      String(Math.floor(Date.now() / 1000)),
      "v1,ok",
    );
    expect(ingestReceivedEvent).toHaveBeenCalled();
    expect(result).toEqual({
      ok: true,
      inboundEmailId: "inb_1",
      deduped: false,
    });
  });

  it("reconciles delivery events and ignores replays by providerEventId", async () => {
    const first = await controller().handleResend(
      { rawBody: Buffer.from("{}") } as never,
      "msg_del_1",
      String(Math.floor(Date.now() / 1000)),
      "v1,ok",
    );
    expect(first).toEqual({ ok: true });
    expect(deliveryCreate).toHaveBeenCalledTimes(1);
    expect(outboundUpdate).toHaveBeenCalledWith({
      where: { id: "out_1" },
      data: { status: "DELIVERED" },
    });

    deliveryFindUnique.mockResolvedValue({ id: "evt_existing" });
    await controller().handleResend(
      { rawBody: Buffer.from("{}") } as never,
      "msg_del_1",
      String(Math.floor(Date.now() / 1000)),
      "v1,ok",
    );
    expect(deliveryCreate).toHaveBeenCalledTimes(1);
  });

  it("upserts suppressions on bounce", async () => {
    verifyResendWebhook.mockReturnValue({
      type: "email.bounced",
      data: { email_id: "prov_1" },
    });
    await controller().handleResend(
      { rawBody: Buffer.from("{}") } as never,
      "msg_bounce",
      String(Math.floor(Date.now() / 1000)),
      "v1,ok",
    );
    expect(suppressionUpsert).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { emailNormalized: "owner@example.com" },
        create: expect.objectContaining({ reason: "HARD_BOUNCE" }),
      }),
    );
  });
});
