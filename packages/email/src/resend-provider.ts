import { createHash } from "node:crypto";
import {
  EMAIL_MAX_ATTEMPTS,
  emailBackoffMs,
  isRetryableEmailHttpStatus,
} from "./retry.js";
import type { EmailMessage, EmailProvider, EmailSendResult } from "./types.js";

export const RESEND_API_BASE_URL = "https://api.resend.com";
export const RESEND_DEFAULT_TIMEOUT_MS = 15_000;

export type ResendFetchLike = (
  input: string,
  init: {
    method: "POST";
    headers: Record<string, string>;
    body: string;
    signal: AbortSignal;
  },
) => Promise<{
  ok: boolean;
  status: number;
  headers: { get(name: string): string | null };
  text(): Promise<string>;
}>;

export type ResendProviderOptions = {
  apiKey: string;
  fromAddress: string;
  timeoutMs?: number;
  fetchImpl?: ResendFetchLike;
  sleep?: (ms: number) => Promise<void>;
};

export class ResendEmailProviderError extends Error {
  constructor(
    readonly code: string,
    message: string,
    readonly status?: number,
  ) {
    super(message);
    this.name = "ResendEmailProviderError";
  }
}

function resolveIdempotencyKey(message: EmailMessage): string {
  if (message.idempotencyKey?.trim()) {
    return message.idempotencyKey.trim().slice(0, 256);
  }
  return createHash("sha256")
    .update(`${message.to}\n${message.subject}\n${message.text}`)
    .digest("hex");
}

/**
 * Provider-neutral Resend HTTPS adapter (no Nest dependency).
 * Never logs API keys or message bodies.
 */
export class ResendEmailProvider implements EmailProvider {
  readonly name = "resend" as const;
  private readonly apiKey: string;
  private readonly fromAddress: string;
  private readonly timeoutMs: number;
  private readonly fetchImpl: ResendFetchLike;
  private readonly sleep: (ms: number) => Promise<void>;

  constructor(options: ResendProviderOptions) {
    const apiKey = options.apiKey?.trim();
    const fromAddress = options.fromAddress?.trim();
    if (!apiKey) {
      throw new ResendEmailProviderError("CONFIG", "RESEND_API_KEY is required");
    }
    if (!fromAddress) {
      throw new ResendEmailProviderError("CONFIG", "MAIL_FROM_ADDRESS is required");
    }
    this.apiKey = apiKey;
    this.fromAddress = fromAddress;
    this.timeoutMs = options.timeoutMs ?? RESEND_DEFAULT_TIMEOUT_MS;
    this.fetchImpl = options.fetchImpl ?? ((input, init) => fetch(input, init));
    this.sleep = options.sleep ?? ((ms) => new Promise((resolve) => setTimeout(resolve, ms)));
  }

  async send(message: EmailMessage): Promise<EmailSendResult> {
    const idempotencyKey = resolveIdempotencyKey(message);
    const payload = JSON.stringify({
      from: this.fromAddress,
      to: [message.to],
      subject: message.subject,
      text: message.text,
      ...(message.html ? { html: message.html } : {}),
    });

    let lastError: ResendEmailProviderError | undefined;
    for (let attempt = 0; attempt < EMAIL_MAX_ATTEMPTS; attempt += 1) {
      const result = await this.requestOnce(payload, idempotencyKey);
      if (result.ok) {
        return { idempotencyKey, providerMessageId: result.providerMessageId };
      }
      lastError = result.error;
      const retryable =
        result.error.code === "TIMEOUT" ||
        result.error.code === "NETWORK" ||
        (result.error.status != null && isRetryableEmailHttpStatus(result.error.status));
      if (!retryable || attempt >= EMAIL_MAX_ATTEMPTS - 1) {
        throw result.error;
      }
      await this.sleep(emailBackoffMs(attempt, result.retryAfter));
    }
    throw lastError ?? new ResendEmailProviderError("REJECTED", "Resend request failed");
  }

  private async requestOnce(
    body: string,
    idempotencyKey: string,
  ): Promise<
    | { ok: true; providerMessageId?: string }
    | { ok: false; error: ResendEmailProviderError; retryAfter: string | null }
  > {
    const controller = new AbortController();
    let timer: ReturnType<typeof setTimeout> | undefined;
    try {
      const timeout = new Promise<never>((_, reject) => {
        timer = setTimeout(() => {
          controller.abort();
          reject(
            new ResendEmailProviderError(
              "TIMEOUT",
              `Resend request timed out after ${this.timeoutMs} ms`,
            ),
          );
        }, this.timeoutMs);
      });
      const response = await Promise.race([
        this.fetchImpl(`${RESEND_API_BASE_URL}/emails`, {
          method: "POST",
          headers: {
            Authorization: `Bearer ${this.apiKey}`,
            "Content-Type": "application/json",
            Accept: "application/json",
            "User-Agent": "opero-email/1.0",
            "Idempotency-Key": idempotencyKey,
          },
          body,
          signal: controller.signal,
        }),
        timeout,
      ]);
      const text = await response.text();
      if (response.ok) {
        let providerMessageId: string | undefined;
        try {
          const parsed = JSON.parse(text) as { id?: string; error?: unknown };
          if (parsed.error) {
            return {
              ok: false,
              error: new ResendEmailProviderError("REJECTED", "Resend rejected the email request", response.status),
              retryAfter: null,
            };
          }
          providerMessageId = typeof parsed.id === "string" ? parsed.id : undefined;
        } catch {
          // non-JSON 2xx still accepted
        }
        return { ok: true, providerMessageId };
      }
      const retryAfter = response.headers.get("retry-after");
      if (response.status === 401 || response.status === 403) {
        return {
          ok: false,
          error: new ResendEmailProviderError("AUTH", "Resend authentication failed", response.status),
          retryAfter: null,
        };
      }
      if (response.status === 429) {
        return {
          ok: false,
          error: new ResendEmailProviderError("RATE_LIMIT", "Resend rate limit exceeded", 429),
          retryAfter,
        };
      }
      return {
        ok: false,
        error: new ResendEmailProviderError(
          "HTTP_ERROR",
          `Resend responded with HTTP ${response.status}`,
          response.status,
        ),
        retryAfter: isRetryableEmailHttpStatus(response.status) ? retryAfter : null,
      };
    } catch (error) {
      if (error instanceof ResendEmailProviderError) {
        return { ok: false, error, retryAfter: null };
      }
      return {
        ok: false,
        error: new ResendEmailProviderError("NETWORK", "Resend request failed"),
        retryAfter: null,
      };
    } finally {
      clearTimeout(timer);
    }
  }
}
