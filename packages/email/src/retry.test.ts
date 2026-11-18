import { describe, expect, it } from "vitest";
import { emailBackoffMs, isRetryableEmailHttpStatus } from "./retry.js";
import { redactEmailSecrets } from "./redact.js";

describe("retry and redaction", () => {
  it("backs off with capped exponential delay", () => {
    expect(emailBackoffMs(0, null)).toBe(250);
    expect(emailBackoffMs(1, null)).toBe(500);
    expect(emailBackoffMs(0, "2")).toBe(2000);
  });

  it("classifies retryable statuses", () => {
    expect(isRetryableEmailHttpStatus(429)).toBe(true);
    expect(isRetryableEmailHttpStatus(503)).toBe(true);
    expect(isRetryableEmailHttpStatus(400)).toBe(false);
  });

  it("redacts secrets and addresses from log strings", () => {
    const redacted = redactEmailSecrets(
      "key=re_abcdefghijklmnopqrstuvwxyz Authorization Bearer abc.def user@opero.africa",
    );
    expect(redacted).not.toContain("re_abcdefghijklmnopqrstuvwxyz");
    expect(redacted).not.toContain("user@opero.africa");
    expect(redacted).toContain("[REDACTED]");
  });
});
