import {
  Controller,
  Get,
  Headers,
  Inject,
  Optional,
  UnauthorizedException,
} from "@nestjs/common";
import { ConfigService } from "@nestjs/config";
import { InjectQueue } from "@nestjs/bullmq";
import { Throttle } from "@nestjs/throttler";
import type { PrismaClient } from "@opero/database";
import { ClamAvScanner } from "@opero/object-storage";
import {
  AI_QUEUE,
  AlertDeduper,
  buildOpsAlertEvents,
  classifyClamAvHealth,
  classifyWorkerHeartbeat,
  CLAMAV_STATUS_REDIS_KEY,
  DIAGNOSTICS_QUEUE,
  DOCUMENTS_QUEUE,
  emitDedupedOpsAlerts,
  redactSensitive,
  REPORTS_QUEUE,
  WORKER_HEARTBEAT_REDIS_KEY,
  type ClamAvProbeState,
  type WorkerHeartbeatPayload,
} from "@opero/shared";
import type { Queue } from "bullmq";
import { Redis } from "ioredis";
import {
  resolveAppEnv,
  resolveEnableApiDocs,
  type ApiEnv,
} from "../config/env";
import { PRISMA_CLIENT } from "../database/database.constants";
import { pilotUploadWindowOpen } from "../documents/pilot-upload-gate";
import {
  evaluateSyntheticEntitlementGate,
  resolveSyntheticEntitlementAllowlist,
  SYNTHETIC_ENTITLEMENT_CODES,
} from "../pilot/synthetic-entitlement-gate";
import { timingSafeStringEqual } from "../security/timing-safe-equal";

type QueueDepths = {
  waiting: number;
  active: number;
  failed: number;
  delayed: number;
  oldestWaitingAgeSec: number | null;
};

async function oldestWaitingAgeSec(queue: Queue): Promise<number | null> {
  try {
    const jobs = await queue.getJobs(["waiting", "delayed"], 0, 0, true);
    const job = jobs[0];
    if (!job?.timestamp) return null;
    return Math.max(0, Math.floor((Date.now() - job.timestamp) / 1000));
  } catch {
    return null;
  }
}

async function queueDepths(queue: Queue | undefined): Promise<QueueDepths | { error: string }> {
  if (!queue) return { error: "unavailable" };
  try {
    const [waiting, active, failed, delayed, oldest] = await Promise.all([
      queue.getWaitingCount(),
      queue.getActiveCount(),
      queue.getFailedCount(),
      queue.getDelayedCount(),
      oldestWaitingAgeSec(queue),
    ]);
    return { waiting, active, failed, delayed, oldestWaitingAgeSec: oldest };
  } catch {
    // Never surface provider/driver error strings to anonymous scrapers.
    return { error: "probe_failed" };
  }
}

/**
 * Staging-verifiable ops snapshot: non-secret config + dependency probes + queue depths.
 * Does not expose secrets, keys, customer data, or raw infrastructure errors.
 */
@Controller("ops")
export class OpsController {
  constructor(
    private readonly config: ConfigService<ApiEnv, true>,
    @Inject(PRISMA_CLIENT) private readonly prisma: PrismaClient,
    @Optional() @InjectQueue(DOCUMENTS_QUEUE) private readonly documentsQueue?: Queue,
    @Optional() @InjectQueue(DIAGNOSTICS_QUEUE) private readonly diagnosticsQueue?: Queue,
    @Optional() @InjectQueue(AI_QUEUE) private readonly aiQueue?: Queue,
    @Optional() @InjectQueue(REPORTS_QUEUE) private readonly reportsQueue?: Queue,
  ) {}

  private version(): string | undefined {
    return (
      this.config.get("APP_VERSION", { infer: true }) ??
      process.env.RAILWAY_GIT_COMMIT_SHA ??
      process.env.npm_package_version
    );
  }

  private assertOpsAuthorized(headers: Record<string, string | string[] | undefined>): void {
    const expected = this.config.get("OPS_STATUS_TOKEN", { infer: true });
    if (!expected) return;

    const rawHeader = headers["x-ops-token"];
    const headerToken = Array.isArray(rawHeader) ? rawHeader[0] : rawHeader;
    const auth = headers.authorization;
    const authValue = Array.isArray(auth) ? auth[0] : auth;
    const bearer =
      typeof authValue === "string" && authValue.toLowerCase().startsWith("bearer ")
        ? authValue.slice(7).trim()
        : undefined;
    const provided = (headerToken?.trim() || bearer || "").trim();
    if (!provided || !timingSafeStringEqual(provided, expected)) {
      throw new UnauthorizedException({
        message: "Ops status token required",
        code: "OPS_STATUS_UNAUTHORIZED",
      });
    }
  }

  /**
   * Probe Redis via BullMQ queue getters (shared connection) instead of opening
   * a new TCP client on every scrape.
   */
  private async probeRedis(): Promise<"ok" | "fail"> {
    const queue = this.documentsQueue ?? this.diagnosticsQueue ?? this.aiQueue ?? this.reportsQueue;
    if (!queue) return "fail";
    try {
      await queue.getWaitingCount();
      return "ok";
    } catch {
      return "fail";
    }
  }

  private createRedisClient(): Redis {
    return new Redis({
      host: this.config.get("REDIS_HOST", { infer: true }),
      port: this.config.get("REDIS_PORT", { infer: true }),
      password: this.config.get("REDIS_PASSWORD", { infer: true }),
      maxRetriesPerRequest: 1,
      lazyConnect: true,
      connectTimeout: 2_000,
    });
  }

  private async readWorkerHeartbeat(): Promise<{
    freshness: ReturnType<typeof classifyWorkerHeartbeat>;
    version?: string;
  }> {
    const redis = this.createRedisClient();
    try {
      await redis.connect();
      const raw = await redis.get(WORKER_HEARTBEAT_REDIS_KEY);
      if (!raw) {
        return { freshness: classifyWorkerHeartbeat(null) };
      }
      const parsed = JSON.parse(raw) as WorkerHeartbeatPayload;
      return {
        freshness: classifyWorkerHeartbeat(parsed.at),
        version: typeof parsed.version === "string" ? parsed.version : undefined,
      };
    } catch {
      return { freshness: classifyWorkerHeartbeat(null) };
    } finally {
      redis.disconnect();
    }
  }

  private async readClamAvStatus(): Promise<ReturnType<typeof classifyClamAvHealth>> {
    const driver = this.config.get("DOCUMENT_SCANNER_DRIVER", { infer: true });
    if (driver === "mock") {
      return classifyClamAvHealth({ state: "skip" });
    }

    const redis = this.createRedisClient();
    let redisState: ClamAvProbeState | null = null;
    let lastOkAt: string | null = null;
    try {
      await redis.connect();
      const raw = await redis.get(CLAMAV_STATUS_REDIS_KEY);
      if (raw) {
        const parsed = JSON.parse(raw) as {
          state?: ClamAvProbeState;
          lastOkAt?: string | null;
        };
        if (parsed.state) redisState = parsed.state;
        lastOkAt = parsed.lastOkAt ?? null;
      }
    } catch {
      // fall through to direct probe
    } finally {
      redis.disconnect();
    }

    if (redisState && redisState !== "skip") {
      if (redisState === "ok") {
        return classifyClamAvHealth({ state: "ok", lastOkAt });
      }
      return classifyClamAvHealth({ state: redisState, lastOkAt });
    }

    // Fallback direct ping (no host/port in response).
    try {
      const scanner = new ClamAvScanner(
        this.config.get("CLAMAV_HOST", { infer: true }),
        this.config.get("CLAMAV_PORT", { infer: true }),
        5_000,
      );
      const ping = await scanner.ping(2_000);
      if (ping.ok) return classifyClamAvHealth({ state: "ok", lastOkAt: new Date().toISOString() });
      return classifyClamAvHealth({ state: ping.status });
    } catch {
      return classifyClamAvHealth({ state: "unavailable" });
    }
  }

  @Get("status")
  @Throttle({ default: { limit: 30, ttl: 60_000 } })
  async getStatus(
    @Headers() headers: Record<string, string | string[] | undefined>,
  ) {
    this.assertOpsAuthorized(headers);

    const appEnv = resolveAppEnv({
      APP_ENV: this.config.get("APP_ENV", { infer: true }),
      NODE_ENV: this.config.get("NODE_ENV", { infer: true }),
    });

    const checks: Record<string, "ok" | "fail"> = {
      database: "fail",
      redis: "fail",
    };

    try {
      await this.prisma.$queryRaw`SELECT 1`;
      checks.database = "ok";
    } catch {
      checks.database = "fail";
    }

    checks.redis = await this.probeRedis();

    const queues = {
      documents: await queueDepths(this.documentsQueue),
      diagnostics: await queueDepths(this.diagnosticsQueue),
      ai: await queueDepths(this.aiQueue),
      reports: await queueDepths(this.reportsQueue),
    };

    const [workerHb, clamav] = await Promise.all([
      this.readWorkerHeartbeat(),
      this.readClamAvStatus(),
    ]);

    const queueSnapshots = Object.entries(queues).flatMap(([name, depth]) => {
      if ("error" in depth) return [];
      return [
        {
          name,
          waiting: depth.waiting,
          active: depth.active,
          failed: depth.failed,
          delayed: depth.delayed,
          oldestWaitingAgeSec: depth.oldestWaitingAgeSec,
        },
      ];
    });

    const rawAlerts = buildOpsAlertEvents({
      service: "api",
      workerHeartbeat: workerHb.freshness,
      clamav,
      queues: queueSnapshots,
    });
    // Per-request dedupe proves classifier wiring; multi-instance scrapers should
    // use Redis/provider native dedupe (see AlertDeduper docs).
    const alerts = emitDedupedOpsAlerts(rawAlerts, new AlertDeduper());

    const status =
      checks.database === "ok" &&
      checks.redis === "ok" &&
      workerHb.freshness.status !== "stale" &&
      workerHb.freshness.status !== "missing" &&
      clamav.status !== "unavailable" &&
      clamav.status !== "unhealthy" &&
      clamav.status !== "stalled"
        ? "ok"
        : "degraded";

    const body = {
      status,
      service: "api",
      timestamp: new Date().toISOString(),
      version: this.version(),
      appEnv,
      paymentProvider: this.config.get("PAYMENT_PROVIDER", { infer: true }),
      apiDocsEnabled: resolveEnableApiDocs({
        APP_ENV: this.config.get("APP_ENV", { infer: true }),
        NODE_ENV: this.config.get("NODE_ENV", { infer: true }),
        ENABLE_API_DOCS: this.config.get("ENABLE_API_DOCS", { infer: true }),
      }),
      pilot: {
        mode: this.config.get("PILOT_MODE", { infer: true }),
        publicRegistrationEnabled: this.config.get("PUBLIC_REGISTRATION_ENABLED", { infer: true }),
        inviteCodeConfigured: Boolean(this.config.get("PILOT_INVITE_CODE", { infer: true })),
        maxOrganizations: this.config.get("PILOT_MAX_ORGANIZATIONS", { infer: true }) ?? null,
        maxUsers: this.config.get("PILOT_MAX_USERS", { infer: true }) ?? null,
      },
      emergency: {
        disableCheckout: this.config.get("EMERGENCY_DISABLE_CHECKOUT", { infer: true }),
        disableUploads: this.config.get("EMERGENCY_DISABLE_UPLOADS", { infer: true }),
      },
      pilotUpload: {
        enabled: this.config.get("PILOT_UPLOAD_ENABLED", { infer: true }),
        orgConfigured: Boolean(this.config.get("PILOT_UPLOAD_ORG_ID", { infer: true })),
        expiresAt: this.config.get("PILOT_UPLOAD_EXPIRES_AT", { infer: true }) ?? null,
        windowOpen: pilotUploadWindowOpen({
          emergencyDisableUploads: this.config.get("EMERGENCY_DISABLE_UPLOADS", { infer: true }),
          pilotUploadEnabled: this.config.get("PILOT_UPLOAD_ENABLED", { infer: true }),
          pilotUploadOrgId: this.config.get("PILOT_UPLOAD_ORG_ID", { infer: true }),
          pilotUploadExpiresAt: this.config.get("PILOT_UPLOAD_EXPIRES_AT", { infer: true }),
        }),
      },
      syntheticEntitlement: (() => {
        const enabled = this.config.get("SYNTHETIC_ENTITLEMENT_ENABLED", { infer: true });
        const orgIdsRaw = this.config.get("SYNTHETIC_ENTITLEMENT_ORG_IDS", { infer: true });
        const gate = evaluateSyntheticEntitlementGate({
          enabled,
          orgIdsRaw,
          expiresAt: this.config.get("SYNTHETIC_ENTITLEMENT_EXPIRES_AT", { infer: true }),
        });
        const allowlist = resolveSyntheticEntitlementAllowlist(orgIdsRaw);
        return {
          enabled,
          windowOpen: gate.ok,
          issuanceOpen: gate.ok,
          revocationAvailable: allowlist.ok,
          allowlistedOrgCount: allowlist.ok ? allowlist.allowlistedOrgIds.length : 0,
          expiresAt: this.config.get("SYNTHETIC_ENTITLEMENT_EXPIRES_AT", { infer: true }) ?? null,
          capabilities: [...SYNTHETIC_ENTITLEMENT_CODES],
        };
      })(),
      checks,
      queues,
      worker: {
        heartbeat: {
          status: workerHb.freshness.status,
          ageSec: workerHb.freshness.ageSec,
          lastSeenAt: workerHb.freshness.lastSeenAt,
          version: workerHb.version ?? null,
        },
      },
      clamav: {
        status: clamav.status,
        code: clamav.code,
        message: clamav.message,
      },
      alerts: alerts.map((event) =>
        redactSensitive({
          domain: event.domain,
          severity: event.severity,
          code: event.code,
          message: event.message,
          occurredAt: event.occurredAt,
          attributes: event.attributes ?? null,
        }),
      ),
      alertNote:
        "External notification recipients are not configured in-app. Wire Railway/uptime monitors to owner-approved contacts only.",
    };

    return redactSensitive(body);
  }
}
