import { normalizeEmailAddress } from "./redact.js";
import type { EmailSuppressionReason } from "./types.js";

export type SuppressionRecord = {
  emailNormalized: string;
  reason: EmailSuppressionReason;
};

export function shouldSuppressSend(
  to: string,
  suppressions: ReadonlyArray<SuppressionRecord>,
): SuppressionRecord | null {
  const normalized = normalizeEmailAddress(to);
  return suppressions.find((s) => s.emailNormalized === normalized) ?? null;
}

export function suppressionReasonFromProviderEvent(
  eventType: string,
): EmailSuppressionReason | null {
  const t = eventType.toLowerCase();
  if (t.includes("bounced") || t.includes("bounce")) {
    return "HARD_BOUNCE";
  }
  if (t.includes("complained") || t.includes("complaint")) {
    return "COMPLAINT";
  }
  return null;
}
