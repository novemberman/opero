import { createHash } from "node:crypto";
import type { EmailMessage, EmailProvider, EmailSendResult } from "./types.js";

function resolveIdempotencyKey(message: EmailMessage): string {
  if (message.idempotencyKey?.trim()) {
    return message.idempotencyKey.trim().slice(0, 256);
  }
  return createHash("sha256")
    .update(`${message.to}\n${message.subject}\n${message.text}`)
    .digest("hex");
}

/** In-memory provider for unit tests — never performs network I/O. */
export class MockEmailProvider implements EmailProvider {
  readonly name = "mock" as const;
  readonly sent: Array<EmailMessage & { idempotencyKey: string }> = [];

  async send(message: EmailMessage): Promise<EmailSendResult> {
    const idempotencyKey = resolveIdempotencyKey(message);
    this.sent.push({ ...message, idempotencyKey });
    return {
      idempotencyKey,
      providerMessageId: `mock_${idempotencyKey.slice(0, 16)}`,
    };
  }
}
