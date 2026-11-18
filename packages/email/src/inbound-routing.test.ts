import { describe, expect, it } from "vitest";
import {
  isAllowedInboundAttachment,
  isLikelyUptimeRobotAlert,
  resolveInboundRoute,
} from "./inbound-routing.js";

describe("inbound routing", () => {
  it("routes operational addresses", () => {
    expect(resolveInboundRoute(["support@opero.africa"]).route).toBe("SUPPORT");
    expect(resolveInboundRoute(["billing@opero.africa"]).route).toBe("BILLING");
    expect(resolveInboundRoute(["operations@opero.africa"]).route).toBe("OPERATIONS");
    expect(resolveInboundRoute(["security@opero.africa"]).route).toBe("SECURITY");
    expect(resolveInboundRoute(["unknown@opero.africa"]).route).toBe("UNKNOWN");
  });

  it("does not invent tenant mapping from recipient alone", () => {
    const result = resolveInboundRoute(["support@opero.africa"]);
    expect(result.matchedRecipient).toBe("support@opero.africa");
    // organizationId is intentionally absent at routing layer
    expect("organizationId" in result).toBe(false);
  });

  it("restricts inbound attachments", () => {
    expect(
      isAllowedInboundAttachment({ contentType: "application/pdf", sizeBytes: 100 }).allowed,
    ).toBe(true);
    expect(
      isAllowedInboundAttachment({
        contentType: "application/x-msdownload",
        sizeBytes: 100,
      }).allowed,
    ).toBe(false);
    expect(
      isAllowedInboundAttachment({
        contentType: "application/pdf",
        sizeBytes: 50 * 1024 * 1024,
      }).reason,
    ).toBe("ATTACHMENT_TOO_LARGE");
  });

  it("detects likely UptimeRobot alerts", () => {
    expect(
      isLikelyUptimeRobotAlert({
        from: "alert@uptimerobot.com",
        subject: "Monitor is DOWN: Opero Production API",
      }),
    ).toBe(true);
    expect(
      isLikelyUptimeRobotAlert({
        from: "friend@example.com",
        subject: "Hello",
      }),
    ).toBe(false);
  });
});
