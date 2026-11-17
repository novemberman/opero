import { describe, expect, it, vi } from "vitest";
import {
  CLAMAV_STATUS_REDIS_KEY,
  WORKER_HEARTBEAT_REDIS_KEY,
  WORKER_HEARTBEAT_THRESHOLDS,
} from "@opero/shared";

vi.mock("ioredis", () => {
  class MockRedis {
    status = "ready";
    set = vi.fn().mockResolvedValue("OK");
    connect = vi.fn().mockResolvedValue(undefined);
    disconnect = vi.fn();
  }
  return { Redis: MockRedis };
});

vi.mock("@opero/object-storage", () => ({
  ClamAvScanner: class {
    ping = vi.fn().mockResolvedValue({ ok: true, status: "ok" });
  },
}));

import { OpsHeartbeatService } from "./ops-heartbeat.service";

function mockConfig(overrides: Record<string, unknown> = {}) {
  const map: Record<string, unknown> = {
    REDIS_HOST: "127.0.0.1",
    REDIS_PORT: 63799,
    REDIS_PASSWORD: "test-password",
    APP_VERSION: "heartbeat-test",
    DOCUMENT_SCANNER_DRIVER: "clamav",
    CLAMAV_HOST: "clamav.internal",
    CLAMAV_PORT: 3310,
    ...overrides,
  };
  return {
    get: vi.fn((key: string) => map[key]),
  };
}

describe("OpsHeartbeatService", () => {
  it("writes durable heartbeat and clamav status keys on tick", async () => {
    const service = new OpsHeartbeatService(mockConfig() as never);
    // Assign redis without starting the interval (avoids fire-and-forget race).
    (service as unknown as { redis: unknown }).redis = new (await import("ioredis")).Redis();
    await service.tick();

    const redis = (service as unknown as { redis: { set: ReturnType<typeof vi.fn> } }).redis;
    expect(redis.set).toHaveBeenCalled();
    const calls = redis.set.mock.calls;
    const heartbeatCall = calls.find((c) => c[0] === WORKER_HEARTBEAT_REDIS_KEY);
    const clamCall = calls.find((c) => c[0] === CLAMAV_STATUS_REDIS_KEY);
    expect(heartbeatCall).toBeTruthy();
    expect(clamCall).toBeTruthy();
    expect(heartbeatCall?.[2]).toBe("EX");
    expect(heartbeatCall?.[3]).toBe(WORKER_HEARTBEAT_THRESHOLDS.redisTtlSec);
    const payload = JSON.parse(String(heartbeatCall?.[1]));
    expect(payload.service).toBe("worker");
    expect(payload.version).toBe("heartbeat-test");
    expect(payload.at).toMatch(/^\d{4}-/);
    expect(JSON.stringify(payload)).not.toMatch(/password|secret|sk_/i);

    const clamPayload = JSON.parse(String(clamCall?.[1]));
    expect(clamPayload.state).toBe("ok");
    expect(JSON.stringify(clamPayload)).not.toMatch(/clamav\.internal|:3310/);
  });

  it("records clamav skip when scanner driver is mock", async () => {
    const service = new OpsHeartbeatService(
      mockConfig({ DOCUMENT_SCANNER_DRIVER: "mock" }) as never,
    );
    (service as unknown as { redis: unknown }).redis = new (await import("ioredis")).Redis();
    await service.tick();
    const redis = (service as unknown as { redis: { set: ReturnType<typeof vi.fn> } }).redis;
    const clamCall = redis.set.mock.calls.find((c) => c[0] === CLAMAV_STATUS_REDIS_KEY);
    expect(clamCall).toBeTruthy();
    expect(JSON.parse(String(clamCall?.[1])).state).toBe("skip");
  });
});
