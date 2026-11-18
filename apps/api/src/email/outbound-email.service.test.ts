import { beforeEach, describe, expect, it, vi } from "vitest";
import { OutboundEmailService } from "./outbound-email.service";

describe("OutboundEmailService", () => {
  const add = vi.fn().mockResolvedValue({});
  const findUnique = vi.fn();
  const create = vi.fn();
  const findMany = vi.fn();
  const auditCreate = vi.fn().mockResolvedValue({});
  const configGet = vi.fn().mockReturnValue("Opero <noreply@opero.africa>");

  beforeEach(() => {
    vi.clearAllMocks();
    configGet.mockReturnValue("Opero <noreply@opero.africa>");
    findMany.mockResolvedValue([]);
    findUnique.mockResolvedValue(null);
    create.mockResolvedValue({ id: "out_1" });
    auditCreate.mockResolvedValue({});
    add.mockResolvedValue({});
  });

  function service() {
    const prisma = {
      emailSuppression: { findMany },
      outboundEmailMessage: { findUnique, create },
      auditEvent: { create: auditCreate },
    };
    const config = { get: configGet };
    const queue = { add };
    return new OutboundEmailService(prisma as never, config as never, queue as never);
  }

  it("creates an outbound row and enqueues BullMQ send", async () => {
    const result = await service().enqueue({
      to: "Owner <owner@example.com>",
      subject: "Hello",
      text: "Body",
      idempotencyKey: "idem-1",
      templateKey: "security_notification",
      organizationId: "org_1",
    });

    expect(result).toEqual({ outboundEmailId: "out_1", status: "QUEUED" });
    expect(create).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({
          organizationId: "org_1",
          toAddressNormalized: "owner@example.com",
          status: "QUEUED",
          idempotencyKey: "idem-1",
        }),
      }),
    );
    expect(add).toHaveBeenCalledWith(
      "email.send",
      expect.objectContaining({ outboundEmailId: "out_1", idempotencyKey: "idem-1" }),
      expect.objectContaining({
        jobId: "email:idem-1",
        attempts: 3,
        backoff: { type: "exponential", delay: 2_000 },
      }),
    );
  });

  it("dedupes duplicate idempotency keys without re-queueing", async () => {
    findUnique.mockResolvedValue({ id: "out_existing" });
    const result = await service().enqueue({
      to: "owner@example.com",
      subject: "Hello",
      text: "Body",
      idempotencyKey: "idem-dup",
    });
    expect(result).toEqual({ outboundEmailId: "out_existing", status: "DEDUPED" });
    expect(create).not.toHaveBeenCalled();
    expect(add).not.toHaveBeenCalled();
  });

  it("suppresses sends for hard-bounced addresses", async () => {
    findMany.mockResolvedValue([
      { emailNormalized: "bad@example.com", reason: "HARD_BOUNCE" },
    ]);
    create.mockResolvedValue({ id: "out_sup" });
    const result = await service().enqueue({
      to: "bad@example.com",
      subject: "Hello",
      text: "Body",
      idempotencyKey: "idem-sup",
    });
    expect(result).toEqual({ outboundEmailId: "out_sup", status: "SUPPRESSED" });
    expect(create).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({
          status: "SUPPRESSED",
          lastErrorCode: "SUPPRESSED_HARD_BOUNCE",
        }),
      }),
    );
    expect(add).not.toHaveBeenCalled();
  });
});
