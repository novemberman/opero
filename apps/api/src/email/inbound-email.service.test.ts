import { describe, expect, it, vi } from "vitest";
import { InboundEmailService } from "./inbound-email.service";

describe("InboundEmailService", () => {
  it("dedupes by provider email id and never sets organizationId for ops routes", async () => {
    const create = vi.fn().mockResolvedValue({
      id: "inb_1",
      route: "OPERATIONS",
    });
    const findFirst = vi.fn().mockResolvedValue(null);
    const auditCreate = vi.fn().mockResolvedValue({});
    const queueAdd = vi.fn().mockResolvedValue({});
    const prisma = {
      inboundEmailMessage: { findFirst, create },
      auditEvent: { create: auditCreate },
    };
    const config = { get: vi.fn().mockReturnValue(90) };
    const service = new InboundEmailService(
      prisma as never,
      config as never,
      { add: queueAdd } as never,
    );

    const result = await service.ingestReceivedEvent({
      providerEventId: "msg_1",
      event: {
        type: "email.received",
        data: {
          email_id: "email_abc",
          from: "alert@uptimerobot.com",
          to: ["operations@opero.africa"],
          subject: "Monitor is DOWN",
          attachments: [{ id: "att_1", filename: "x.pdf" }],
        },
      },
    });

    expect(result.deduped).toBe(false);
    expect(result.route).toBe("OPERATIONS");
    expect(create).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({
          organizationId: null,
          route: "OPERATIONS",
          scanStatus: "PENDING",
          legalHold: false,
        }),
      }),
    );
    expect(auditCreate).toHaveBeenCalled();
    expect(queueAdd).toHaveBeenCalledWith(
      "email.inbound.hydrate",
      expect.objectContaining({
        inboundEmailId: "inb_1",
        organizationId: null,
        providerEmailId: "email_abc",
      }),
      expect.objectContaining({ jobId: "email-hydrate:inb_1" }),
    );
  });

  it("returns deduped when provider email already exists", async () => {
    const prisma = {
      inboundEmailMessage: {
        findFirst: vi.fn().mockResolvedValue({ id: "inb_existing", route: "SUPPORT" }),
        create: vi.fn(),
      },
      auditEvent: { create: vi.fn() },
    };
    const service = new InboundEmailService(
      prisma as never,
      { get: vi.fn().mockReturnValue(90) } as never,
      { add: vi.fn() } as never,
    );
    const result = await service.ingestReceivedEvent({
      providerEventId: "msg_2",
      event: {
        type: "email.received",
        data: {
          email_id: "email_abc",
          to: ["support@opero.africa"],
          from: "a@b.co",
          subject: "Hi",
        },
      },
    });
    expect(result.deduped).toBe(true);
    expect(prisma.inboundEmailMessage.create).not.toHaveBeenCalled();
  });
});
