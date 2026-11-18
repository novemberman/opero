import { describe, expect, it } from "vitest";
import { assertSafeAttachmentFilename, sanitizeAttachmentFilename } from "./filenames.js";
import {
  assertInboundAttachmentKeyAccess,
  buildInboundAttachmentQuarantineKey,
} from "./quarantine-paths.js";
import { computeEmailRetentionUntil, isEmailPurgeEligible } from "./retention.js";

describe("attachment filename and quarantine paths", () => {
  it("strips path traversal from filenames", () => {
    expect(sanitizeAttachmentFilename("../../etc/passwd")).toBe("passwd");
    expect(sanitizeAttachmentFilename("..\\windows\\system32\\x.dll")).toBe("x.dll");
    expect(sanitizeAttachmentFilename("")).toBe("attachment.bin");
  });

  it("rejects unsafe filenames after sanitization edge cases", () => {
    expect(() => assertSafeAttachmentFilename("../x")).toThrow(/Unsafe/);
    expect(() => assertSafeAttachmentFilename("a/b")).toThrow(/Unsafe/);
  });

  it("scopes quarantine keys by tenant and blocks cross-tenant access", () => {
    const opsKey = buildInboundAttachmentQuarantineKey({
      organizationId: null,
      inboundEmailId: "inb_1",
      attachmentId: "att_1",
      filename: "invoice.pdf",
    });
    expect(opsKey).toBe("email/inbound/inb_1/att_1/invoice.pdf");
    expect(() =>
      assertInboundAttachmentKeyAccess({ organizationId: null, key: opsKey }),
    ).not.toThrow();
    expect(() =>
      assertInboundAttachmentKeyAccess({
        organizationId: null,
        key: "org/org_other/email/inbound/inb_1/att_1/invoice.pdf",
      }),
    ).toThrow(/must not use tenant/);

    const tenantKey = buildInboundAttachmentQuarantineKey({
      organizationId: "org_1",
      inboundEmailId: "inb_2",
      attachmentId: "att_2",
      filename: "a.pdf",
    });
    expect(tenantKey.startsWith("org/org_1/email/inbound/")).toBe(true);
    expect(() =>
      assertInboundAttachmentKeyAccess({
        organizationId: "org_2",
        key: tenantKey,
      }),
    ).toThrow(/organization mismatch/);
  });
});

describe("email retention", () => {
  it("computes retention windows and legal-hold exceptions", () => {
    const from = new Date("2026-01-01T00:00:00.000Z");
    const until = computeEmailRetentionUntil(from, 90);
    expect(until.toISOString()).toBe("2026-04-01T00:00:00.000Z");
    expect(
      isEmailPurgeEligible({
        retentionUntil: until,
        legalHold: false,
        purgedAt: null,
        at: new Date("2026-04-02T00:00:00.000Z"),
      }),
    ).toBe(true);
    expect(
      isEmailPurgeEligible({
        retentionUntil: until,
        legalHold: true,
        purgedAt: null,
        at: new Date("2026-04-02T00:00:00.000Z"),
      }),
    ).toBe(false);
    expect(
      isEmailPurgeEligible({
        retentionUntil: until,
        legalHold: false,
        purgedAt: new Date("2026-04-02T00:00:00.000Z"),
        at: new Date("2026-04-03T00:00:00.000Z"),
      }),
    ).toBe(false);
  });
});
