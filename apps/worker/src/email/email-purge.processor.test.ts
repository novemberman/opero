import { beforeEach, describe, expect, it, vi } from "vitest";
import { MemoryObjectStorage } from "@opero/object-storage";
import { EmailPurgeProcessor } from "./email-purge.processor";

describe("EmailPurgeProcessor", () => {
  const inboundFindMany = vi.fn();
  const inboundUpdate = vi.fn();
  const attachmentUpdate = vi.fn();
  const outboundFindMany = vi.fn();
  const outboundUpdate = vi.fn();
  const deliveryUpdate = vi.fn();
  const auditCreate = vi.fn();

  beforeEach(() => {
    vi.clearAllMocks();
    inboundFindMany.mockResolvedValue([]);
    outboundFindMany.mockResolvedValue([]);
    inboundUpdate.mockResolvedValue({});
    attachmentUpdate.mockResolvedValue({});
    outboundUpdate.mockResolvedValue({});
    deliveryUpdate.mockResolvedValue({});
    auditCreate.mockResolvedValue({});
  });

  function processor(enabled = true) {
    return new EmailPurgeProcessor(
      {
        inboundEmailMessage: { findMany: inboundFindMany, update: inboundUpdate },
        inboundEmailAttachment: { update: attachmentUpdate },
        outboundEmailMessage: { findMany: outboundFindMany, update: outboundUpdate },
        emailDeliveryEvent: { update: deliveryUpdate },
        auditEvent: { create: auditCreate },
      } as never,
      new MemoryObjectStorage(),
      {
        get: (key: string) => {
          if (key === "EMAIL_PURGE_ENABLED") return enabled;
          if (key === "EMAIL_PURGE_BATCH_SIZE") return 100;
          return undefined;
        },
      } as never,
    );
  }

  it("is a no-op when purge disabled", async () => {
    const result = await processor(false).process({
      name: "email.purge",
      data: {},
    } as never);
    expect(result).toEqual({ purgedInbound: 0, purgedOutbound: 0 });
    expect(inboundFindMany).not.toHaveBeenCalled();
  });

  it("purges expired inbound attachments and respects legal hold", async () => {
    const storage = new MemoryObjectStorage();
    await storage.putObject({
      bucket: "opero-documents",
      key: "email/accepted/inb_old/att_1/a.pdf",
      body: Buffer.from("pdf"),
    });
    inboundFindMany.mockResolvedValue([
      {
        id: "inb_old",
        organizationId: null,
        route: "OPERATIONS",
        legalHold: false,
        purgedAt: null,
        retentionUntil: new Date("2020-01-01T00:00:00.000Z"),
        attachments: [
          {
            id: "att_1",
            purgedAt: null,
            quarantineKey: null,
            storageKey: "email/accepted/inb_old/att_1/a.pdf",
          },
        ],
      },
      {
        id: "inb_hold",
        organizationId: null,
        route: "SECURITY",
        legalHold: true,
        purgedAt: null,
        retentionUntil: new Date("2020-01-01T00:00:00.000Z"),
        attachments: [],
      },
    ]);

    const proc = new EmailPurgeProcessor(
      {
        inboundEmailMessage: { findMany: inboundFindMany, update: inboundUpdate },
        inboundEmailAttachment: { update: attachmentUpdate },
        outboundEmailMessage: { findMany: outboundFindMany, update: outboundUpdate },
        emailDeliveryEvent: { update: deliveryUpdate },
        auditEvent: { create: auditCreate },
      } as never,
      storage,
      {
        get: (key: string) => {
          if (key === "EMAIL_PURGE_ENABLED") return true;
          if (key === "EMAIL_PURGE_BATCH_SIZE") return 100;
          return undefined;
        },
      } as never,
    );

    const result = await proc.process({
      name: "email.purge",
      data: { requestedAt: "2026-01-01T00:00:00.000Z" },
    } as never);

    // legalHold row is filtered by isEmailPurgeEligible inside loop (still returned by query mock)
    expect(result.purgedInbound).toBe(1);
    expect(attachmentUpdate).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { id: "att_1" },
        data: expect.objectContaining({ storageKey: null, purgedAt: expect.any(Date) }),
      }),
    );
    expect(inboundUpdate).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { id: "inb_old" },
        data: expect.objectContaining({ subject: "[purged]", purgedAt: expect.any(Date) }),
      }),
    );
    expect(auditCreate).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({ action: "email.inbound.purged" }),
      }),
    );
    await expect(
      storage.getObjectBuffer({
        bucket: "opero-documents",
        key: "email/accepted/inb_old/att_1/a.pdf",
      }),
    ).rejects.toThrow();
  });

  it("idempotently purges outbound rows and redacts delivery payloads", async () => {
    outboundFindMany.mockResolvedValue([
      {
        id: "out_1",
        organizationId: "org_1",
        templateKey: "security_notification",
        legalHold: false,
        purgedAt: null,
        retentionUntil: new Date("2020-01-01T00:00:00.000Z"),
        deliveryEvents: [{ id: "evt_1", payloadRedacted: { eventType: "email.delivered" } }],
      },
    ]);

    const result = await processor(true).process({
      name: "email.purge",
      data: { requestedAt: "2026-01-01T00:00:00.000Z", organizationId: "org_1" },
    } as never);

    expect(result.purgedOutbound).toBe(1);
    expect(deliveryUpdate).toHaveBeenCalledWith(
      expect.objectContaining({
        data: { payloadRedacted: { purged: true } },
      }),
    );
    expect(outboundUpdate).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({ subject: "[purged]", purgedAt: expect.any(Date) }),
      }),
    );
  });
});
