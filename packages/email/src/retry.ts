export const EMAIL_MAX_ATTEMPTS = 3;
export const EMAIL_RETRYABLE_HTTP = new Set([429, 500, 502, 503, 504]);

export function emailBackoffMs(attempt: number, retryAfterHeader: string | null): number {
  if (retryAfterHeader) {
    const seconds = Number(retryAfterHeader);
    if (Number.isFinite(seconds) && seconds >= 0) {
      return Math.min(Math.ceil(seconds * 1000), 10_000);
    }
  }
  return Math.min(250 * 2 ** attempt, 2_000);
}

export function isRetryableEmailHttpStatus(status: number): boolean {
  return EMAIL_RETRYABLE_HTTP.has(status);
}
