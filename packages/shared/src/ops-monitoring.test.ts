import { describe, expect, it } from "vitest";
import {
  AlertDeduper,
  buildOperationalEvent,
  buildOpsAlertEvents,
  classifyClamAvHealth,
  classifyQueueBacklog,
  classifyWorkerHeartbeat,
  DEFAULT_ALERT_RULES,
  DOMAIN_DEFAULT_SEVERITY,
  emitDedupedOpsAlerts,
  redactSensitive,
  WORKER_HEARTBEAT_THRESHOLDS,
} from "./ops-monitoring";

describe("ops-monitoring", () => {
  it("classifies P0 domains for financial and AI budget signals", () => {
    expect(DOMAIN_DEFAULT_SEVERITY.financial_integrity).toBe("P0");
    expect(DOMAIN_DEFAULT_SEVERITY.ai_budget).toBe("P0");
    expect(DOMAIN_DEFAULT_SEVERITY.korapay_webhook).toBe("P0");
    expect(DOMAIN_DEFAULT_SEVERITY.tenant_isolation).toBe("P0");
    expect(DOMAIN_DEFAULT_SEVERITY.queue_backlog).toBe("P2");
  });

  it("redacts secrets from nested payloads", () => {
    const redacted = redactSensitive({
      authorization: "Bearer abc.def.ghi",
      nested: { api_key: "sk_live_shouldhide", note: "ok" },
      message: "used sk_live_ABCDEFG123 and Bearer eyJhbGciOi.payload.sig",
    }) as Record<string, unknown>;

    expect(redacted.authorization).toBe("[REDACTED]");
    expect((redacted.nested as Record<string, unknown>).api_key).toBe("[REDACTED]");
    expect((redacted.nested as Record<string, unknown>).note).toBe("ok");
    expect(String(redacted.message)).toContain("[REDACTED]");
    expect(String(redacted.message)).not.toContain("sk_live_ABCDEFG123");
  });

  it("builds structured events with default severity and redacted attributes", () => {
    const event = buildOperationalEvent({
      id: "evt-1",
      domain: "payment_fulfilment",
      code: "FULFILMENT_DEFERRED",
      message: "Verified payment not fulfilled",
      service: "api",
      attributes: { token: "secret-value", reference: "opero_abc" },
    });
    expect(event.severity).toBe("P0");
    expect(event.attributes?.token).toBe("[REDACTED]");
    expect(event.attributes?.reference).toBe("opero_abc");
  });

  it("deduplicates alerts within the configured window", () => {
    const deduper = new AlertDeduper();
    const event = buildOperationalEvent({
      id: "evt-2",
      domain: "api_uptime",
      code: "API_DOWN",
      message: "ready fail",
      service: "api",
    });
    const t0 = 1_000_000;
    expect(deduper.shouldEmit(event, t0)).toBe(true);
    expect(deduper.shouldEmit(event, t0 + 30_000)).toBe(false);
    expect(deduper.shouldEmit(event, t0 + 121_000)).toBe(true);
    expect(deduper.route(event)).toBe("page");
  });

  it("classifies queue backlog thresholds", () => {
    expect(classifyQueueBacklog({ waiting: 10, failed: 30 })?.severity).toBe("P1");
    expect(classifyQueueBacklog({ waiting: 150, failed: 0 })?.code).toBe("QUEUE_BACKLOG");
    expect(classifyQueueBacklog({ waiting: 1, failed: 0 })).toBeNull();
    expect(
      classifyQueueBacklog({ waiting: 0, failed: 8, previousFailed: 2 })?.code,
    ).toBe("DEAD_LETTER_GROWTH");
  });

  it("classifies worker heartbeat freshness and recovery", () => {
    const now = Date.parse("2026-11-17T12:00:00.000Z");
    expect(classifyWorkerHeartbeat(null, now).status).toBe("missing");
    expect(
      classifyWorkerHeartbeat(new Date(now - 30_000).toISOString(), now).status,
    ).toBe("ok");
    expect(
      classifyWorkerHeartbeat(
        new Date(now - (WORKER_HEARTBEAT_THRESHOLDS.freshSec + 10) * 1000).toISOString(),
        now,
      ).status,
    ).toBe("soft_stale");
    expect(
      classifyWorkerHeartbeat(
        new Date(now - (WORKER_HEARTBEAT_THRESHOLDS.hardStaleSec + 1) * 1000).toISOString(),
        now,
      ).status,
    ).toBe("stale");
  });

  it("classifies ClamAV unavailable, unhealthy, stalled, and recovery", () => {
    expect(classifyClamAvHealth({ state: "unavailable" }).code).toBe("CLAMAV_UNAVAILABLE");
    expect(classifyClamAvHealth({ state: "unhealthy" }).code).toBe("CLAMAV_UNHEALTHY");
    expect(classifyClamAvHealth({ state: "stalled" }).code).toBe("CLAMAV_STALLED");
    expect(classifyClamAvHealth({ state: "ok" }).severity).toBeNull();
    expect(classifyClamAvHealth({ state: "skip" }).status).toBe("skip");
    const stalledByAge = classifyClamAvHealth({
      state: "ok",
      lastOkAt: "2026-11-17T11:00:00.000Z",
      nowMs: Date.parse("2026-11-17T12:00:00.000Z"),
      stalledAfterSec: 300,
    });
    expect(stalledByAge.status).toBe("stalled");
  });

  it("builds and dedupes ops alert events for failure then recovery", () => {
    const now = new Date("2026-11-17T12:00:00.000Z");
    const failureEvents = buildOpsAlertEvents({
      now,
      workerHeartbeat: classifyWorkerHeartbeat(null, now.getTime()),
      clamav: classifyClamAvHealth({ state: "unavailable" }),
      queues: [
        {
          name: "documents",
          waiting: 120,
          active: 0,
          failed: 0,
          delayed: 0,
          oldestWaitingAgeSec: 1000,
        },
      ],
    });
    expect(failureEvents.some((e) => e.code === "WORKER_HEARTBEAT_MISSING")).toBe(true);
    expect(failureEvents.some((e) => e.code === "CLAMAV_UNAVAILABLE")).toBe(true);
    expect(failureEvents.some((e) => e.code === "QUEUE_BACKLOG")).toBe(true);

    const deduper = new AlertDeduper();
    const first = emitDedupedOpsAlerts(failureEvents, deduper, now.getTime());
    const second = emitDedupedOpsAlerts(failureEvents, deduper, now.getTime() + 1_000);
    expect(first.length).toBeGreaterThan(0);
    expect(second.length).toBe(0);

    const recovery = buildOpsAlertEvents({
      now,
      workerHeartbeat: classifyWorkerHeartbeat(now.toISOString(), now.getTime()),
      clamav: classifyClamAvHealth({ state: "ok" }),
      queues: [{ name: "documents", waiting: 0, active: 0, failed: 0, delayed: 0 }],
    });
    expect(recovery).toHaveLength(0);
  });

  it("exposes a complete default rule catalog", () => {
    expect(DEFAULT_ALERT_RULES.length).toBeGreaterThanOrEqual(15);
    const domains = new Set(DEFAULT_ALERT_RULES.map((r) => r.domain));
    expect(domains.has("financial_integrity")).toBe(true);
    expect(domains.has("emergency_switch")).toBe(true);
  });
});
