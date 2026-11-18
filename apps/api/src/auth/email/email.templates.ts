/**
 * Auth-facing template wrappers. Canonical builders live in `@opero/email`.
 */
import {
  buildPasswordResetEmail as buildPasswordResetEmailCore,
  buildVerificationEmail as buildVerificationEmailCore,
} from "@opero/email";
import type { EmailMessage } from "./email.port";

export function buildVerificationEmail(input: {
  to: string;
  appOrigin: string;
  token: string;
  ttlHours: number;
}): EmailMessage {
  const built = buildVerificationEmailCore(input);
  return {
    to: built.to,
    subject: built.subject,
    text: built.text,
    html: built.html,
    idempotencyKey: built.idempotencyKey,
  };
}

export function buildPasswordResetEmail(input: {
  to: string;
  appOrigin: string;
  token: string;
  ttlHours: number;
}): EmailMessage {
  const built = buildPasswordResetEmailCore(input);
  return {
    to: built.to,
    subject: built.subject,
    text: built.text,
    html: built.html,
    idempotencyKey: built.idempotencyKey,
  };
}
