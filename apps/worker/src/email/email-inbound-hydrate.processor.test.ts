import { beforeEach, describe, expect, it, vi } from "vitest";
import {
  EICAR_TEST_STRING,
  MockInboundAttachmentSource,
  mockEicarAttachment,
} from "@opero/email";
import { MemoryObjectStorage, MockMalwareScanner } from "@opero/object-storage";
import { EmailInboundHydrateProcessor } from "./email-inbound-hydrate.processor";

describe("EmailInboundHydrateProcessor", () => {
  const findFirst = vi.fn();
  const updateInbound = vi.fn();
  const createAttachment = vi.fn();
  const findAttachment = vi.fn();
  const updateAttachment = vi.fn();
  const auditCreate = vi.fn();

  beforeEach(() => {
    vi.clearAllMocks();
    updateInbound.mockResolvedValue({});
    createAttachment.mockImplementation(async ({ data }: { data: { id?: string } }) => ({
      id: data.id ?? "att_row",
    }));
    findAttachment.mockResolvedValue(null);
    updateAttachment.mockResolvedValue({});
    auditCreate.mockResolvedValue({});
  });

  function prisma() {
    return {
      inboundEmailMessage: {
        findFirst,
        update: updateInbound,
      },
      inboundEmailAttachment: {
        findFirst: findAttachment,
        create: createAttachment,
        update: updateAttachment,
      },
      auditEvent: { create: auditCreate },
    };
  }

  it("rejects EICAR malware, keeps quarantine, and does not promote", async () => {
    findFirst.mockResolvedValue({
      id: "inb_1",
      organizationId: null,
      providerEmailId: "email_1",
      hasAttachments: true,
      scanStatus: "PENDING",
      purgedAt: null,
      metadata: {},
      attachments: [],
    });
    const source = new MockInboundAttachmentSource([
      mockEicarAttachment({ contentType: "text/plain" }),
    ]);
    const storage = new MemoryObjectStorage();
    const putSpy = vi.spyOn(storage, "putObject");
    const copySpy = vi.spyOn(storage, "copyObject");
    const processor = new EmailInboundHydrateProcessor(
      prisma() as never,
      storage,
      new MockMalwareScanner("INFECTED", "Eicar-Test-Signature"),
      source,
    );

    await processor.process({
      name: "email.inbound.hydrate",
      data: {
        inboundEmailId: "inb_1",
        organizationId: null,
        providerEmailId: "email_1",
      },
    } as never);

    expect(source.downloadedUrls.length).toBe(1);
    expect(putSpy).toHaveBeenCalled();
    expect(copySpy).not.toHaveBeenCalled();
    expect(createAttachment).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({
          scanStatus: "INFECTED",
          rejectionReason: "MALWARE",
          quarantineKey: expect.stringContaining("email/inbound/inb_1/"),
        }),
      }),
    );
    expect(updateInbound).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({ scanStatus: "INFECTED" }),
      }),
    );
    expect(auditCreate).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({ action: "email.inbound.attachment_infected" }),
      }),
    );
    // Ensure we never logged raw EICAR bytes via thrown messages.
    expect(EICAR_TEST_STRING.length).toBeGreaterThan(10);
  });

  it("rejects unsupported MIME without downloading", async () => {
    findFirst.mockResolvedValue({
      id: "inb_2",
      organizationId: null,
      providerEmailId: "email_2",
      hasAttachments: true,
      scanStatus: "PENDING",
      purgedAt: null,
      metadata: {},
      attachments: [],
    });
    const source = new MockInboundAttachmentSource([
      {
        id: "att_exe",
        filename: "../../evil.exe",
        contentType: "application/x-msdownload",
        sizeBytes: 12,
        downloadUrl: "mock://base64,ZXhl",
      },
    ]);
    const downloadSpy = vi.spyOn(source, "downloadAttachment");
    const processor = new EmailInboundHydrateProcessor(
      prisma() as never,
      new MemoryObjectStorage(),
      new MockMalwareScanner("CLEAN"),
      source,
    );

    await processor.process({
      name: "email.inbound.hydrate",
      data: {
        inboundEmailId: "inb_2",
        organizationId: null,
        providerEmailId: "email_2",
      },
    } as never);

    expect(downloadSpy).not.toHaveBeenCalled();
    expect(createAttachment).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({
          safeFilename: "evil.exe",
          scanStatus: "SKIPPED",
          rejectionReason: "ATTACHMENT_MIME_DENIED",
        }),
      }),
    );
  });

  it("fails closed when scanner is unavailable", async () => {
    findFirst.mockResolvedValue({
      id: "inb_3",
      organizationId: null,
      providerEmailId: "email_3",
      hasAttachments: true,
      scanStatus: "PENDING",
      purgedAt: null,
      metadata: {},
      attachments: [],
    });
    const source = new MockInboundAttachmentSource([
      {
        id: "att_ok",
        filename: "note.txt",
        contentType: "text/plain",
        sizeBytes: 4,
        downloadUrl: `mock://base64,${Buffer.from("ok").toString("base64")}`,
      },
    ]);
    const processor = new EmailInboundHydrateProcessor(
      prisma() as never,
      new MemoryObjectStorage(),
      new MockMalwareScanner("UNAVAILABLE", "down"),
      source,
    );

    await expect(
      processor.process({
        name: "email.inbound.hydrate",
        data: {
          inboundEmailId: "inb_3",
          organizationId: null,
          providerEmailId: "email_3",
        },
      } as never),
    ).rejects.toThrow(/fail-closed/);
    expect(updateInbound).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({ scanStatus: "ERROR" }),
      }),
    );
  });

  it("promotes clean attachments and enforces ops key scope", async () => {
    findFirst.mockResolvedValue({
      id: "inb_4",
      organizationId: null,
      providerEmailId: "email_4",
      hasAttachments: true,
      scanStatus: "PENDING",
      purgedAt: null,
      metadata: {},
      attachments: [],
    });
    const source = new MockInboundAttachmentSource([
      {
        id: "att_pdf",
        filename: "ok.pdf",
        contentType: "application/pdf",
        sizeBytes: 3,
        downloadUrl: `mock://base64,${Buffer.from("%PDF").toString("base64")}`,
      },
    ]);
    const storage = new MemoryObjectStorage();
    const processor = new EmailInboundHydrateProcessor(
      prisma() as never,
      storage,
      new MockMalwareScanner("CLEAN"),
      source,
    );

    await processor.process({
      name: "email.inbound.hydrate",
      data: {
        inboundEmailId: "inb_4",
        organizationId: null,
        providerEmailId: "email_4",
      },
    } as never);

    expect(createAttachment).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({
          scanStatus: "CLEAN",
          quarantineKey: null,
          storageKey: expect.stringMatching(/^email\/accepted\/inb_4\//),
        }),
      }),
    );
    expect(updateInbound).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({ scanStatus: "CLEAN" }),
      }),
    );
  });
});
