import {
  Injectable,
  Logger,
  OnModuleDestroy,
  OnModuleInit,
} from "@nestjs/common";
import { ConfigService } from "@nestjs/config";
import { ClamAvScanner } from "@opero/object-storage";
import {
  CLAMAV_STATUS_REDIS_KEY,
  WORKER_HEARTBEAT_REDIS_KEY,
  WORKER_HEARTBEAT_THRESHOLDS,
  type WorkerHeartbeatPayload,
} from "@opero/shared";
import { Redis } from "ioredis";
import type { WorkerEnv } from "../config/env";

type ClamAvStatusPayload = {
  at: string;
  state: "ok" | "unavailable" | "unhealthy" | "skip";
  lastOkAt?: string | null;
};

/**
 * Durable worker heartbeat + ClamAV probe writer (Redis).
 * API `/ops/status` reads these keys for stale-worker / scanner detection.
 */
@Injectable()
export class OpsHeartbeatService implements OnModuleInit, OnModuleDestroy {
  private readonly logger = new Logger(OpsHeartbeatService.name);
  private redis: Redis | null = null;
  private timer: NodeJS.Timeout | null = null;
  private lastClamOkAt: string | null = null;
  private tickInFlight = false;

  constructor(private readonly config: ConfigService<WorkerEnv, true>) {}

  onModuleInit(): void {
    this.redis = new Redis({
      host: this.config.get("REDIS_HOST", { infer: true }),
      port: this.config.get("REDIS_PORT", { infer: true }),
      password: this.config.get("REDIS_PASSWORD", { infer: true }),
      maxRetriesPerRequest: 1,
      lazyConnect: true,
      connectTimeout: 5_000,
    });
    void this.tick();
    this.timer = setInterval(
      () => void this.tick(),
      WORKER_HEARTBEAT_THRESHOLDS.writeIntervalSec * 1000,
    );
    this.timer.unref?.();
  }

  async onModuleDestroy(): Promise<void> {
    if (this.timer) {
      clearInterval(this.timer);
      this.timer = null;
    }
    if (this.redis) {
      this.redis.disconnect();
      this.redis = null;
    }
  }

  /** Visible for isolated unit tests. */
  async tick(): Promise<void> {
    if (this.tickInFlight || !this.redis) return;
    this.tickInFlight = true;
    try {
      if (this.redis.status !== "ready") {
        await this.redis.connect().catch(() => undefined);
      }
      const version =
        this.config.get("APP_VERSION", { infer: true }) ??
        process.env.RAILWAY_GIT_COMMIT_SHA ??
        undefined;
      const heartbeat: WorkerHeartbeatPayload = {
        at: new Date().toISOString(),
        service: "worker",
        version,
        pid: process.pid,
      };
      await this.redis.set(
        WORKER_HEARTBEAT_REDIS_KEY,
        JSON.stringify(heartbeat),
        "EX",
        WORKER_HEARTBEAT_THRESHOLDS.redisTtlSec,
      );

      const clamav = await this.probeClamAv();
      await this.redis.set(
        CLAMAV_STATUS_REDIS_KEY,
        JSON.stringify(clamav),
        "EX",
        WORKER_HEARTBEAT_THRESHOLDS.redisTtlSec,
      );
    } catch (error) {
      this.logger.warn(
        `Ops heartbeat write failed: ${error instanceof Error ? error.message : "unknown"}`,
      );
    } finally {
      this.tickInFlight = false;
    }
  }

  private async probeClamAv(): Promise<ClamAvStatusPayload> {
    const at = new Date().toISOString();
    if (this.config.get("DOCUMENT_SCANNER_DRIVER", { infer: true }) === "mock") {
      return { at, state: "skip", lastOkAt: null };
    }
    const scanner = new ClamAvScanner(
      this.config.get("CLAMAV_HOST", { infer: true }),
      this.config.get("CLAMAV_PORT", { infer: true }),
      5_000,
    );
    const result = await scanner.ping(2_000);
    if (result.ok) {
      this.lastClamOkAt = at;
      return { at, state: "ok", lastOkAt: this.lastClamOkAt };
    }
    return {
      at,
      state: result.status,
      lastOkAt: this.lastClamOkAt,
    };
  }
}
