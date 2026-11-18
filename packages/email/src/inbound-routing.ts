import { normalizeEmailAddress } from "./redact.js";
import {
  INBOUND_ATTACHMENT_ALLOWED_MIME,
  INBOUND_ATTACHMENT_MAX_BYTES,
  OPERATIONAL_INBOUND_ADDRESSES,
  type InboundEmailRoute,
} from "./types.js";

const ROUTE_BY_ADDRESS: Record<string, InboundEmailRoute> = {
  [OPERATIONAL_INBOUND_ADDRESSES.support]: "SUPPORT",
  [OPERATIONAL_INBOUND_ADDRESSES.billing]: "BILLING",
  [OPERATIONAL_INBOUND_ADDRESSES.operations]: "OPERATIONS",
  [OPERATIONAL_INBOUND_ADDRESSES.security]: "SECURITY",
};

export function routeInboundRecipient(recipient: string): InboundEmailRoute {
  const normalized = normalizeEmailAddress(recipient);
  return ROUTE_BY_ADDRESS[normalized] ?? "UNKNOWN";
}

/**
 * Pick the primary operational route from a To/Cc list.
 * Never maps inbound mail onto a customer tenant automatically.
 */
export function resolveInboundRoute(recipients: string[]): {
  route: InboundEmailRoute;
  matchedRecipient: string | null;
} {
  for (const recipient of recipients) {
    const route = routeInboundRecipient(recipient);
    if (route !== "UNKNOWN") {
      return { route, matchedRecipient: normalizeEmailAddress(recipient) };
    }
  }
  return { route: "UNKNOWN", matchedRecipient: null };
}

export function isAllowedInboundAttachment(input: {
  contentType: string;
  sizeBytes: number;
}): { allowed: boolean; reason?: string } {
  if (input.sizeBytes > INBOUND_ATTACHMENT_MAX_BYTES) {
    return { allowed: false, reason: "ATTACHMENT_TOO_LARGE" };
  }
  const mime = input.contentType.split(";")[0]?.trim().toLowerCase() ?? "";
  const allowed = (INBOUND_ATTACHMENT_ALLOWED_MIME as readonly string[]).includes(mime);
  if (!allowed) {
    return { allowed: false, reason: "ATTACHMENT_MIME_DENIED" };
  }
  return { allowed: true };
}

/** UptimeRobot Free-plan alerts arrive via Gmail forward → operations@ only after owner configures forwarding. */
export function isLikelyUptimeRobotAlert(input: {
  from: string;
  subject: string;
}): boolean {
  const from = normalizeEmailAddress(input.from);
  const subject = input.subject.toLowerCase();
  const fromOk =
    from.endsWith("@uptimerobot.com") ||
    from.endsWith("@mail.uptimerobot.com") ||
    from.endsWith("@itrinity.com") ||
    from.includes("uptimerobot");
  const subjectOk =
    subject.includes("down") ||
    subject.includes("up") ||
    subject.includes("uptimerobot") ||
    subject.includes("monitor");
  return fromOk && subjectOk;
}
