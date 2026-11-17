/**
 * Operational monitoring primitives for Opero M15.
 * Pure helpers — no network I/O. Suitable for API/worker alert emission and unit tests.
 */

export const alertSeverities = ["P0", "P1", "P2", "P3"] as const;
export type AlertSeverity = (typeof alertSeverities)[number];

export const operationalDomains = [
  "api_uptime",
  "web_availability",
  "worker_heartbeat",
  "queue_backlog",
  "failed_jobs",
  "database",
  "storage",
  "clamav",
  "upload_pipeline",
  "diagnostics",
  "ai_provider",
  "ai_budget",
  "korapay_webhook",
  "payment_fulfilment",
  "authentication",
  "privilege_change",
  "emergency_switch",
  "financial_integrity",
  "tenant_isolation",
] as const;

export type OperationalDomain = (typeof operationalDomains)[number];

/** Default severity classification for known operational signals. */
export const DOMAIN_DEFAULT_SEVERITY: Record<OperationalDomain, AlertSeverity> = {
  api_uptime: "P1",
  web_availability: "P1",
  worker_heartbeat: "P1",
  queue_backlog: "P2",
  failed_jobs: "P1",
  database: "P1",
  storage: "P1",
  clamav: "P1",
  upload_pipeline: "P1",
  diagnostics: "P1",
  ai_provider: "P1",
  ai_budget: "P0",
  korapay_webhook: "P0",
  payment_fulfilment: "P0",
  authentication: "P1",
  privilege_change: "P0",
  emergency_switch: "P0",
  financial_integrity: "P0",
  tenant_isolation: "P0",
};

export type OperationalEvent = {
  id: string;
  domain: OperationalDomain;
  severity: AlertSeverity;
  code: string;
  message: string;
  service: "api" | "worker" | "web" | "ops";
  organizationId?: string;
  correlationId?: string;
  occurredAt: string;
  /** Non-secret structured attributes (already redacted). */
  attributes?: Record<string, string | number | boolean | null>;
};

export type AlertRule = {
  id: string;
  domain: OperationalDomain;
  severity: AlertSeverity;
  /** Human-readable condition for runbooks / dashboards. */
  condition: string;
  /** Dedup window in seconds. */
  dedupeWindowSec: number;
  /** Suggested routing — templates only; no external destinations configured. */
  route: "page" | "ticket" | "log" | "digest";
};

export const DEFAULT_ALERT_RULES: readonly AlertRule[] = [
  {
    id: "fin-integrity",
    domain: "financial_integrity",
    severity: "P0",
    condition: "Payment/entitlement mismatch, duplicate fulfilment, or ledger imbalance",
    dedupeWindowSec: 300,
    route: "page",
  },
  {
    id: "tenant-isolation",
    domain: "tenant_isolation",
    severity: "P0",
    condition: "Cross-tenant resource access or data exposure detected",
    dedupeWindowSec: 60,
    route: "page",
  },
  {
    id: "korapay-webhook-fail",
    domain: "korapay_webhook",
    severity: "P0",
    condition: "Signature failure spike or unmatched successful charges",
    dedupeWindowSec: 300,
    route: "page",
  },
  {
    id: "payment-fulfilment-fail",
    domain: "payment_fulfilment",
    severity: "P0",
    condition: "Verified payment not fulfilled within SLA",
    dedupeWindowSec: 300,
    route: "page",
  },
  {
    id: "ai-budget-exhaust",
    domain: "ai_budget",
    severity: "P0",
    condition: "AI budget reservation refused or campaign cap approached under live mode",
    dedupeWindowSec: 600,
    route: "page",
  },
  {
    id: "ungoverned-ai",
    domain: "ai_provider",
    severity: "P0",
    condition: "Live AI call attempted without acceptance governor / allowlist",
    dedupeWindowSec: 60,
    route: "page",
  },
  {
    id: "emergency-switch-flip",
    domain: "emergency_switch",
    severity: "P0",
    condition: "Emergency uploads/checkout flags changed unexpectedly",
    dedupeWindowSec: 120,
    route: "page",
  },
  {
    id: "privilege-change",
    domain: "privilege_change",
    severity: "P0",
    condition: "Unexpected role elevation or OWNER grant outside audit workflow",
    dedupeWindowSec: 120,
    route: "page",
  },
  {
    id: "api-down",
    domain: "api_uptime",
    severity: "P1",
    condition: "/health or /ready failing for >2 consecutive probes",
    dedupeWindowSec: 120,
    route: "page",
  },
  {
    id: "web-down",
    domain: "web_availability",
    severity: "P1",
    condition: "Public web origin non-2xx for >2 consecutive probes",
    dedupeWindowSec: 120,
    route: "page",
  },
  {
    id: "worker-heartbeat",
    domain: "worker_heartbeat",
    severity: "P1",
    condition: "No worker heartbeat / queue consumption for >5 minutes",
    dedupeWindowSec: 180,
    route: "page",
  },
  {
    id: "db-connectivity",
    domain: "database",
    severity: "P1",
    condition: "Database probe fail on /ready or /ops/status",
    dedupeWindowSec: 120,
    route: "page",
  },
  {
    id: "storage-unavailable",
    domain: "storage",
    severity: "P1",
    condition: "Object storage probe fail",
    dedupeWindowSec: 180,
    route: "ticket",
  },
  {
    id: "clamav-down",
    domain: "clamav",
    severity: "P1",
    condition: "ClamAV unavailable; uploads blocked or unscanned",
    dedupeWindowSec: 300,
    route: "ticket",
  },
  {
    id: "upload-pipeline",
    domain: "upload_pipeline",
    severity: "P1",
    condition: "Elevated document job failure rate",
    dedupeWindowSec: 300,
    route: "ticket",
  },
  {
    id: "diagnostic-failures",
    domain: "diagnostics",
    severity: "P1",
    condition: "Elevated diagnostic job failure rate",
    dedupeWindowSec: 300,
    route: "ticket",
  },
  {
    id: "ai-provider-fail",
    domain: "ai_provider",
    severity: "P1",
    condition: "AI provider errors / timeouts under governed mode",
    dedupeWindowSec: 300,
    route: "ticket",
  },
  {
    id: "auth-anomalies",
    domain: "authentication",
    severity: "P1",
    condition: "Auth failure spike or CSRF/session anomalies",
    dedupeWindowSec: 300,
    route: "ticket",
  },
  {
    id: "queue-backlog",
    domain: "queue_backlog",
    severity: "P2",
    condition: "Waiting jobs > threshold or oldest job age elevated",
    dedupeWindowSec: 600,
    route: "digest",
  },
  {
    id: "failed-jobs",
    domain: "failed_jobs",
    severity: "P2",
    condition: "Failed queue depth elevated but below P1 spike",
    dedupeWindowSec: 600,
    route: "digest",
  },
] as const;

const SECRET_KEY_PATTERN =
  /(password|secret|token|authorization|api[_-]?key|cookie|set-cookie|private[_-]?key|sk_live|sk_test|Bearer\s+)/i;

const REDACT_VALUE_PATTERN =
  /\b(sk_(live|test)_[A-Za-z0-9]+|Bearer\s+[A-Za-z0-9._-]+|eyJ[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+)\b/g;

/** Redact secrets from structured log/event payloads. */
export function redactSensitive(
  value: unknown,
  keyHint = "",
): unknown {
  if (value == null) return value;
  if (typeof value === "string") {
    if (SECRET_KEY_PATTERN.test(keyHint)) return "[REDACTED]";
    return value.replace(REDACT_VALUE_PATTERN, "[REDACTED]");
  }
  if (typeof value === "number" || typeof value === "boolean") return value;
  if (Array.isArray(value)) {
    return value.map((item) => redactSensitive(item, keyHint));
  }
  if (typeof value === "object") {
    const out: Record<string, unknown> = {};
    for (const [k, v] of Object.entries(value as Record<string, unknown>)) {
      out[k] = SECRET_KEY_PATTERN.test(k) ? "[REDACTED]" : redactSensitive(v, k);
    }
    return out;
  }
  return String(value);
}

export function buildOperationalEvent(input: {
  id: string;
  domain: OperationalDomain;
  code: string;
  message: string;
  service: OperationalEvent["service"];
  severity?: AlertSeverity;
  organizationId?: string;
  correlationId?: string;
  occurredAt?: Date;
  attributes?: Record<string, unknown>;
}): OperationalEvent {
  const severity = input.severity ?? DOMAIN_DEFAULT_SEVERITY[input.domain];
  const attributes = input.attributes
    ? (redactSensitive(input.attributes) as Record<string, string | number | boolean | null>)
    : undefined;
  return {
    id: input.id,
    domain: input.domain,
    severity,
    code: input.code,
    message: input.message,
    service: input.service,
    organizationId: input.organizationId,
    correlationId: input.correlationId,
    occurredAt: (input.occurredAt ?? new Date()).toISOString(),
    attributes,
  };
}

export function alertDedupeKey(event: Pick<OperationalEvent, "domain" | "code" | "organizationId">): string {
  return [event.domain, event.code, event.organizationId ?? "_"].join(":");
}

/**
 * In-memory alert deduplicator for tests and single-process routing mocks.
 * Production scrapers should use Redis/externals — this proves rule behavior only.
 */
export class AlertDeduper {
  private readonly lastEmitted = new Map<string, number>();

  constructor(private readonly rulesByDomain: Map<OperationalDomain, AlertRule> = defaultRulesByDomain()) {}

  shouldEmit(event: OperationalEvent, nowMs = Date.now()): boolean {
    const rule = this.rulesByDomain.get(event.domain);
    const windowSec = rule?.dedupeWindowSec ?? 300;
    const key = alertDedupeKey(event);
    const prev = this.lastEmitted.get(key);
    if (prev != null && nowMs - prev < windowSec * 1000) {
      return false;
    }
    this.lastEmitted.set(key, nowMs);
    return true;
  }

  route(event: OperationalEvent): AlertRule["route"] {
    return this.rulesByDomain.get(event.domain)?.route ?? "log";
  }
}

function defaultRulesByDomain(): Map<OperationalDomain, AlertRule> {
  const map = new Map<OperationalDomain, AlertRule>();
  for (const rule of DEFAULT_ALERT_RULES) {
    if (!map.has(rule.domain)) map.set(rule.domain, rule);
  }
  return map;
}

/** Failed-depth increase that elevates to dead-letter growth (P1). */
export const DEAD_LETTER_GROWTH_DELTA = 5;

export function classifyQueueBacklog(input: {
  waiting: number;
  failed: number;
  oldestWaitingAgeSec?: number;
  /** Prior failed depth for dead-letter growth detection (same scrape window / baseline). */
  previousFailed?: number;
}): { severity: AlertSeverity | null; code: string; message: string } | null {
  if (input.failed >= 25) {
    return {
      severity: "P1",
      code: "QUEUE_FAILED_SPIKE",
      message: `Failed jobs elevated (${input.failed})`,
    };
  }
  if (
    input.previousFailed != null &&
    input.failed > input.previousFailed &&
    input.failed - input.previousFailed >= DEAD_LETTER_GROWTH_DELTA
  ) {
    return {
      severity: "P1",
      code: "DEAD_LETTER_GROWTH",
      message: `Dead-letter/failed depth grew by ${input.failed - input.previousFailed} (now ${input.failed})`,
    };
  }
  if (input.waiting >= 100 || (input.oldestWaitingAgeSec ?? 0) >= 900) {
    return {
      severity: "P2",
      code: "QUEUE_BACKLOG",
      message: `Queue backlog waiting=${input.waiting} oldestAgeSec=${input.oldestWaitingAgeSec ?? "n/a"}`,
    };
  }
  if (input.failed >= 5) {
    return {
      severity: "P2",
      code: "QUEUE_FAILED_ELEVATED",
      message: `Failed jobs elevated (${input.failed})`,
    };
  }
  return null;
}

/** Redis key written by the worker ops heartbeat loop; read by API `/ops/status`. */
export const WORKER_HEARTBEAT_REDIS_KEY = "opero:ops:worker:heartbeat" as const;
/** Redis key for last ClamAV probe result written by the worker. */
export const CLAMAV_STATUS_REDIS_KEY = "opero:ops:clamav:status" as const;

/** Heartbeat freshness thresholds (seconds since last durable beat). */
export const WORKER_HEARTBEAT_THRESHOLDS = {
  /** Worker should refresh at least this often. */
  writeIntervalSec: 30,
  /** Age at or below this is healthy. */
  freshSec: 90,
  /** Soft stale → P2 (degraded). */
  softStaleSec: 300,
  /** Hard stale / missing → P1. */
  hardStaleSec: 300,
  /** Redis TTL for the heartbeat key. */
  redisTtlSec: 600,
} as const;

export type WorkerHeartbeatPayload = {
  at: string;
  version?: string;
  service: "worker";
  pid?: number;
};

export type WorkerHeartbeatFreshness =
  | { status: "ok"; ageSec: number; lastSeenAt: string }
  | { status: "soft_stale"; ageSec: number; lastSeenAt: string; severity: "P2"; code: "WORKER_HEARTBEAT_SOFT_STALE" }
  | { status: "stale"; ageSec: number; lastSeenAt: string; severity: "P1"; code: "WORKER_HEARTBEAT_STALE" }
  | { status: "missing"; ageSec: null; lastSeenAt: null; severity: "P1"; code: "WORKER_HEARTBEAT_MISSING" };

export function classifyWorkerHeartbeat(
  lastSeenAt: string | null | undefined,
  nowMs = Date.now(),
): WorkerHeartbeatFreshness {
  if (!lastSeenAt) {
    return {
      status: "missing",
      ageSec: null,
      lastSeenAt: null,
      severity: "P1",
      code: "WORKER_HEARTBEAT_MISSING",
    };
  }
  const parsed = Date.parse(lastSeenAt);
  if (!Number.isFinite(parsed)) {
    return {
      status: "missing",
      ageSec: null,
      lastSeenAt: null,
      severity: "P1",
      code: "WORKER_HEARTBEAT_MISSING",
    };
  }
  const ageSec = Math.max(0, Math.floor((nowMs - parsed) / 1000));
  if (ageSec <= WORKER_HEARTBEAT_THRESHOLDS.freshSec) {
    return { status: "ok", ageSec, lastSeenAt };
  }
  if (ageSec <= WORKER_HEARTBEAT_THRESHOLDS.softStaleSec) {
    return {
      status: "soft_stale",
      ageSec,
      lastSeenAt,
      severity: "P2",
      code: "WORKER_HEARTBEAT_SOFT_STALE",
    };
  }
  return {
    status: "stale",
    ageSec,
    lastSeenAt,
    severity: "P1",
    code: "WORKER_HEARTBEAT_STALE",
  };
}

export type ClamAvProbeState = "ok" | "unavailable" | "unhealthy" | "stalled" | "skip";

export type ClamAvHealthClassification = {
  status: ClamAvProbeState;
  severity: AlertSeverity | null;
  code: string | null;
  message: string;
};

/**
 * Classify ClamAV probe outcomes.
 * - unavailable: cannot connect / timeout
 * - unhealthy: connected but unexpected protocol response
 * - stalled: last successful probe older than soft threshold while uploads may be open
 * - skip: mock driver / not configured for this process
 */
export function classifyClamAvHealth(input: {
  state: ClamAvProbeState;
  lastOkAt?: string | null;
  nowMs?: number;
  stalledAfterSec?: number;
}): ClamAvHealthClassification {
  const stalledAfterSec = input.stalledAfterSec ?? 300;
  if (input.state === "skip") {
    return { status: "skip", severity: null, code: null, message: "ClamAV probe skipped (mock/not configured)" };
  }
  if (input.state === "unavailable") {
    return {
      status: "unavailable",
      severity: "P1",
      code: "CLAMAV_UNAVAILABLE",
      message: "ClamAV unreachable; uploads must fail closed",
    };
  }
  if (input.state === "unhealthy") {
    return {
      status: "unhealthy",
      severity: "P1",
      code: "CLAMAV_UNHEALTHY",
      message: "ClamAV responded unexpectedly",
    };
  }
  if (input.state === "stalled") {
    return {
      status: "stalled",
      severity: "P1",
      code: "CLAMAV_STALLED",
      message: "ClamAV probe stalled / no recent successful ping",
    };
  }
  if (input.lastOkAt) {
    const ageSec = Math.max(0, Math.floor(((input.nowMs ?? Date.now()) - Date.parse(input.lastOkAt)) / 1000));
    if (Number.isFinite(ageSec) && ageSec > stalledAfterSec) {
      return {
        status: "stalled",
        severity: "P1",
        code: "CLAMAV_STALLED",
        message: `ClamAV last ok ${ageSec}s ago (threshold ${stalledAfterSec}s)`,
      };
    }
  }
  return { status: "ok", severity: null, code: null, message: "ClamAV healthy" };
}

export type OpsQueueSnapshot = {
  name: string;
  waiting: number;
  active: number;
  failed: number;
  delayed: number;
  oldestWaitingAgeSec?: number | null;
  previousFailed?: number;
};

/**
 * Build dedupe-ready operational alert events from an ops snapshot (pure; no I/O).
 * Callers should run results through `AlertDeduper` before external emit.
 */
export function buildOpsAlertEvents(input: {
  service?: OperationalEvent["service"];
  now?: Date;
  workerHeartbeat?: WorkerHeartbeatFreshness;
  clamav?: ClamAvHealthClassification;
  queues?: OpsQueueSnapshot[];
}): OperationalEvent[] {
  const service = input.service ?? "ops";
  const occurredAt = input.now ?? new Date();
  const events: OperationalEvent[] = [];

  if (input.workerHeartbeat && input.workerHeartbeat.status !== "ok") {
    const hb = input.workerHeartbeat;
    events.push(
      buildOperationalEvent({
        id: `worker-hb-${hb.code}`,
        domain: "worker_heartbeat",
        code: hb.code,
        message:
          hb.status === "missing"
            ? "Worker heartbeat missing from Redis"
            : `Worker heartbeat ${hb.status} ageSec=${hb.ageSec}`,
        service,
        severity: hb.severity,
        occurredAt,
        attributes: {
          status: hb.status,
          ageSec: hb.ageSec,
          lastSeenAt: hb.lastSeenAt,
        },
      }),
    );
  }

  if (input.clamav?.severity && input.clamav.code) {
    events.push(
      buildOperationalEvent({
        id: `clamav-${input.clamav.code}`,
        domain: "clamav",
        code: input.clamav.code,
        message: input.clamav.message,
        service,
        severity: input.clamav.severity,
        occurredAt,
        attributes: { status: input.clamav.status },
      }),
    );
  }

  for (const queue of input.queues ?? []) {
    const classified = classifyQueueBacklog({
      waiting: queue.waiting,
      failed: queue.failed,
      oldestWaitingAgeSec: queue.oldestWaitingAgeSec ?? undefined,
      previousFailed: queue.previousFailed,
    });
    if (!classified?.severity) continue;
    const domain = classified.code.startsWith("QUEUE_FAILED") || classified.code === "DEAD_LETTER_GROWTH"
      ? "failed_jobs"
      : "queue_backlog";
    events.push(
      buildOperationalEvent({
        id: `queue-${queue.name}-${classified.code}`,
        domain,
        code: classified.code,
        message: `${queue.name}: ${classified.message}`,
        service,
        severity: classified.severity,
        occurredAt,
        attributes: {
          queue: queue.name,
          waiting: queue.waiting,
          failed: queue.failed,
          oldestWaitingAgeSec: queue.oldestWaitingAgeSec ?? null,
        },
      }),
    );
  }

  return events;
}

/** Emit only events that pass the dedupe window (mutates deduper state). */
export function emitDedupedOpsAlerts(
  events: OperationalEvent[],
  deduper: AlertDeduper,
  nowMs = Date.now(),
): OperationalEvent[] {
  return events.filter((event) => deduper.shouldEmit(event, nowMs));
}
