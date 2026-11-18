import { beforeEach, describe, expect, it, vi } from "vitest";
import { EmailSendProcessor } from "./email-send.processor";

describe("EmailSendProcessor", () => {
  const findFirst = vi.fn();
  const update = vi.fn();
  const auditCreate = vi.fn();
  const send = vi.fn();

  beforeEach(() => {
    vi.clearAllMocks();
    findFirst.mockResolvedValue({
      id: "out_1",
      organizationId: "org_1",
      status: "QUEUED",
      idempotencyKey: "idem-1",
      providerMessageId: null,
      templateKey: "security_notification",
    });
    update.mockResolvedValue({});
    auditCreate.mockResolvedValue({});
    send.mockResolvedValue({ providerMessageId: "re_msg_1" });
  });

  function processor() {
    return new EmailSendProcessor(
      {
        outboundEmailMessage: { findFirst, update },
        auditEvent: { create: auditCreate },
      } as never,
      { send } as never,
    );
  }

  it("marks SENT after successful provider send", async () => {
    await processor().process({
      name: "email.send",
      data: {
        outboundEmailId: "out_1",
        organizationId: "org_1",
        to: "owner@example.com",
        subject: "Hi",
        text: "Body",
        idempotencyKey: "idem-1",
        templateKey: "security_notification",
      },
    } as never);

    expect(send).toHaveBeenCalledWith(
      expect.objectContaining({ to: "owner@example.com", idempotencyKey: "idem-1" }),
    );
    expect(update).toHaveBeenLastCalledWith({
      where: { id: "out_1" },
      data: expect.objectContaining({
        status: "SENT",
        providerMessageId: "re_msg_1",
        lastErrorCode: null,
      }),
    });
  });

  it("skips already-sent rows (idempotent worker retry)", async () => {
    findFirst.mockResolvedValue({
      id: "out_1",
      organizationId: "org_1",
      status: "SENT",
      idempotencyKey: "idem-1",
      providerMessageId: "re_msg_1",
      templateKey: null,
    });
    await processor().process({
      name: "email.send",
      data: {
        outboundEmailId: "out_1",
        organizationId: "org_1",
        to: "owner@example.com",
        subject: "Hi",
        text: "Body",
        idempotencyKey: "idem-1",
        templateKey: null,
      },
    } as never);
    expect(send).not.toHaveBeenCalled();
  });

  it("marks FAILED and rethrows on provider failure", async () => {
    send.mockRejectedValue(Object.assign(new Error("boom"), { code: "HTTP_ERROR" }));
    await expect(
      processor().process({
        name: "email.send",
        data: {
          outboundEmailId: "out_1",
          organizationId: "org_1",
          to: "owner@example.com",
          subject: "Hi",
          text: "Body",
          idempotencyKey: "idem-1",
          templateKey: null,
        },
      } as never),
    ).rejects.toThrow(/boom/);
    expect(update).toHaveBeenLastCalledWith({
      where: { id: "out_1" },
      data: { status: "FAILED", lastErrorCode: "HTTP_ERROR" },
    });
  });
});
