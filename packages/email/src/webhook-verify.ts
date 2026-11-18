import { createHmac, timingSafeEqual } from "node:crypto";
import { z } from "zod";

export type ResendWebhookHeaders = {
  id: string;
  timestamp: string;
  signature: string;
};

const webhookEnvelopeSchema = z.object({
  type: z.string().min(1),
  created_at: z.string().optional(),
  data: z.record(z.string(), z.unknown()).optional(),
});

export type VerifiedResendWebhook = z.infer<typeof webhookEnvelopeSchema>;

/**
 * Verify a Resend (Svix-signed) webhook.
 * Uses the raw body string exactly as received — do not re-serialize JSON.
 */
export function verifyResendWebhook(input: {
  payload: string;
  headers: ResendWebhookHeaders;
  webhookSecret: string;
  /** Reject timestamps older than this many seconds (default 5 minutes). */
  toleranceSeconds?: number;
}): VerifiedResendWebhook {
  const secret = input.webhookSecret.trim();
  if (!secret) {
    throw new Error("RESEND_WEBHOOK_SECRET is required");
  }
  const { id, timestamp, signature } = input.headers;
  if (!id?.trim() || !timestamp?.trim() || !signature?.trim()) {
    throw new Error("Missing Svix webhook headers");
  }

  const tolerance = input.toleranceSeconds ?? 300;
  const ts = Number(timestamp);
  if (!Number.isFinite(ts)) {
    throw new Error("Invalid Svix timestamp");
  }
  const now = Math.floor(Date.now() / 1000);
  if (Math.abs(now - ts) > tolerance) {
    throw new Error("Svix timestamp outside tolerance");
  }

  const secretBytes = decodeSvixSecret(secret);
  const signedContent = `${id}.${timestamp}.${input.payload}`;
  const expected = createHmac("sha256", secretBytes).update(signedContent).digest("base64");

  const candidates = signature
    .split(" ")
    .map((part) => part.trim())
    .filter(Boolean)
    .map((part) => {
      const [, value] = part.split(",", 2);
      return value ?? part.replace(/^v1,/, "");
    });

  const matched = candidates.some((candidate) => safeEqualBase64(candidate, expected));
  if (!matched) {
    throw new Error("Invalid Svix webhook signature");
  }

  let parsed: unknown;
  try {
    parsed = JSON.parse(input.payload);
  } catch {
    throw new Error("Webhook payload is not valid JSON");
  }
  return webhookEnvelopeSchema.parse(parsed);
}

function decodeSvixSecret(secret: string): Buffer {
  if (secret.startsWith("whsec_")) {
    return Buffer.from(secret.slice("whsec_".length), "base64");
  }
  return Buffer.from(secret, "base64");
}

function safeEqualBase64(a: string, b: string): boolean {
  try {
    const ba = Buffer.from(a);
    const bb = Buffer.from(b);
    if (ba.length !== bb.length) {
      return false;
    }
    return timingSafeEqual(ba, bb);
  } catch {
    return false;
  }
}

export const RESEND_OUTBOUND_WEBHOOK_EVENTS = [
  "email.sent",
  "email.delivered",
  "email.delivery_delayed",
  "email.complained",
  "email.bounced",
  "email.opened",
  "email.clicked",
] as const;

export const RESEND_INBOUND_WEBHOOK_EVENTS = ["email.received"] as const;

export function mapResendEventToOutboundStatus(
  eventType: string,
): "SENT" | "DELIVERED" | "BOUNCED" | "COMPLAINED" | null {
  switch (eventType) {
    case "email.sent":
      return "SENT";
    case "email.delivered":
      return "DELIVERED";
    case "email.bounced":
      return "BOUNCED";
    case "email.complained":
      return "COMPLAINED";
    default:
      return null;
  }
}
