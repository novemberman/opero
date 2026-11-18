import { createHmac } from "node:crypto";
import { describe, expect, it } from "vitest";
import { verifyResendWebhook } from "./webhook-verify.js";

function sign(secretBase64: string, id: string, timestamp: string, payload: string): string {
  const secret = Buffer.from(secretBase64, "base64");
  const digest = createHmac("sha256", secret)
    .update(`${id}.${timestamp}.${payload}`)
    .digest("base64");
  return `v1,${digest}`;
}

describe("verifyResendWebhook", () => {
  const secretBytes = Buffer.from("test-webhook-secret-value!!").toString("base64");
  const webhookSecret = `whsec_${secretBytes}`;
  const payload = JSON.stringify({
    type: "email.received",
    created_at: "2026-11-18T00:00:00.000Z",
    data: { email_id: "email_123" },
  });

  it("accepts a valid Svix signature", () => {
    const id = "msg_test_1";
    const timestamp = String(Math.floor(Date.now() / 1000));
    const signature = sign(secretBytes, id, timestamp, payload);
    const event = verifyResendWebhook({
      payload,
      headers: { id, timestamp, signature },
      webhookSecret,
    });
    expect(event.type).toBe("email.received");
  });

  it("rejects forged signatures", () => {
    const id = "msg_test_2";
    const timestamp = String(Math.floor(Date.now() / 1000));
    expect(() =>
      verifyResendWebhook({
        payload,
        headers: { id, timestamp, signature: "v1,forged" },
        webhookSecret,
      }),
    ).toThrow(/Invalid Svix webhook signature/);
  });

  it("rejects replayed timestamps outside tolerance", () => {
    const id = "msg_test_3";
    const timestamp = String(Math.floor(Date.now() / 1000) - 10_000);
    const signature = sign(secretBytes, id, timestamp, payload);
    expect(() =>
      verifyResendWebhook({
        payload,
        headers: { id, timestamp, signature },
        webhookSecret,
        toleranceSeconds: 60,
      }),
    ).toThrow(/tolerance/);
  });
});
