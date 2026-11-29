import { z } from "zod";

const boolFromEnv = z
  .union([z.boolean(), z.enum(["true", "false", "1", "0"])])
  .default(false)
  .transform((value) => value === true || value === "true" || value === "1");

export const apiEnvSchema = z
  .object({
    NODE_ENV: z.enum(["development", "test", "production"]).default("development"),
    APP_ENV: z.enum(["development", "test", "staging", "production"]).optional(),
    APP_VERSION: z.string().min(1).optional(),
    API_HOST: z.string().min(1).default("127.0.0.1"),
    API_PORT: z.coerce.number().int().min(1).max(65535).default(3001),
    CORS_ORIGINS: z.string().default("http://127.0.0.1:3000,http://localhost:3000"),
    LOG_LEVEL: z.enum(["fatal", "error", "warn", "info", "debug", "trace"]).default("info"),
    DATABASE_URL: z.string().min(1),
    APP_ORIGIN: z.string().url().default("http://127.0.0.1:3000"),
    SESSION_COOKIE_NAME: z.string().min(1).default("opero_session"),
    CSRF_COOKIE_NAME: z.string().min(1).default("opero_csrf"),
    CSRF_SECRET: z.string().min(32),
    COOKIE_SECURE: z
      .union([z.boolean(), z.enum(["true", "false", "1", "0"])])
      .optional()
      .transform((value) => {
        if (value === undefined) return undefined;
        return value === true || value === "true" || value === "1";
      }),
    COOKIE_DOMAIN: z.string().min(1).optional(),
    TRUST_PROXY: boolFromEnv.default(false),
    SESSION_TTL_HOURS: z.coerce.number().int().min(1).max(720).default(168),
    AUTH_TOKEN_TTL_HOURS: z.coerce.number().int().min(1).max(168).default(24),
    /**
     * `dev` — local filesystem sink only (forbidden in staging/production).
     * `mock` — staging-safe filesystem sink; never calls Resend (forbidden in production).
     * `resend` — live provider.
     */
    MAIL_DRIVER: z.enum(["dev", "smtp", "resend", "mock"]).default("dev"),
    MAIL_DIR: z.string().min(1).default(".data/mail"),
    MAIL_FROM_ADDRESS: z.string().min(3).optional(),
    MAIL_TIMEOUT_MS: z.coerce.number().int().min(1000).max(120_000).default(15_000),
    SMTP_URL: z.string().optional(),
    RESEND_API_KEY: z.string().optional(),
    /** Svix signing secret for Resend webhooks (inbound + delivery events). */
    RESEND_WEBHOOK_SECRET: z.string().optional(),
    EMAIL_RETENTION_DAYS: z.coerce.number().int().min(1).max(3650).default(90),
    EMAIL_PURGE_ENABLED: boolFromEnv.default(true),
    EMAIL_PURGE_BATCH_SIZE: z.coerce.number().int().min(1).max(500).default(100),
    EMAIL_PURGE_INTERVAL_MS: z.coerce.number().int().min(60_000).max(86_400_000).default(3_600_000),
    AUTH_THROTTLE_DISABLED: boolFromEnv,
    AUTH_LOGIN_THROTTLE_LIMIT: z.coerce.number().int().min(1).max(1000).default(10),
    AUTH_LOGIN_THROTTLE_TTL_MS: z.coerce.number().int().min(1000).max(3_600_000).default(60_000),
    REDIS_HOST: z.string().min(1).default("127.0.0.1"),
    REDIS_PORT: z.coerce.number().int().min(1).max(65535).default(63799),
    REDIS_PASSWORD: z.string().min(1).default("replace-with-local-dev-password"),
    DOCUMENT_STORAGE_DRIVER: z.enum(["filesystem", "s3", "memory"]).default("filesystem"),
    DOCUMENT_STORAGE_ROOT: z.string().min(1).default(".data/object-storage"),
    S3_ENDPOINT: z.string().optional(),
    S3_REGION: z.string().default("us-east-1"),
    S3_ACCESS_KEY_ID: z.string().optional(),
    S3_SECRET_ACCESS_KEY: z.string().optional(),
    S3_FORCE_PATH_STYLE: boolFromEnv.default(true),
    S3_SSE: z.enum(["none", "AES256"]).default("none"),
    S3_QUARANTINE_BUCKET: z.string().min(1).default("opero-quarantine"),
    S3_DOCUMENTS_BUCKET: z.string().min(1).default("opero-documents"),
    /** Defaults to documents bucket; use a dedicated bucket in staging/prod when provisioned. */
    S3_REPORTS_BUCKET: z.string().min(1).optional(),
    S3_PRESIGN_TTL_SECONDS: z.coerce.number().int().min(30).max(3600).default(120),
    DOCUMENT_MAX_BYTES: z.coerce.number().int().min(1024).max(50_000_000).default(20_971_520),
    DOCUMENT_UPLOAD_TTL_MINUTES: z.coerce.number().int().min(5).max(1440).default(30),
    DOCUMENT_RETENTION_DAYS: z.coerce.number().int().min(1).max(3650).default(365),
    DOCUMENT_SCANNER_DRIVER: z.enum(["clamav", "mock"]).default("clamav"),
    CLAMAV_HOST: z.string().min(1).default("127.0.0.1"),
    CLAMAV_PORT: z.coerce.number().int().min(1).max(65535).default(3310),
    AI_PROVIDER: z.enum(["mock", "openai"]).default("mock"),
    OPENAI_API_KEY: z.string().optional(),
    OPENAI_BASE_URL: z.string().url().optional(),
    OPENAI_MODEL: z.string().min(1).optional(),
    AI_TIMEOUT_MS: z.coerce.number().int().min(1000).max(120_000).default(30_000),
    AI_MAX_RETRIES: z.coerce.number().int().min(0).max(5).default(1),
    AI_SHARE_STRUCTURED_CONTEXT: boolFromEnv.default(true),
    /**
     * M14-B isolated live-AI acceptance budget mode. Default false.
     * When true: gpt-4o-mini allowlist, synthetic diagnostic allowlist,
     * max 3 provider requests (incl. retries), max $5 estimated spend.
     */
    AI_ACCEPTANCE_MODE: boolFromEnv.default(false),
    AI_ACCEPTANCE_DIAGNOSTIC_IDS: z.string().optional(),
    AI_ACCEPTANCE_MAX_PROVIDER_REQUESTS: z.coerce.number().int().min(1).max(3).default(3),
    AI_ACCEPTANCE_MAX_SPEND_USD: z.coerce.number().positive().max(5).default(5),
    AI_ACCEPTANCE_MAX_INPUT_TOKENS: z.coerce.number().int().min(100).max(128_000).default(12_000),
    AI_ACCEPTANCE_MAX_OUTPUT_TOKENS: z.coerce.number().int().min(1).max(16_384).default(4_000),
    /**
     * Commercial live-AI mode (separate from isolated acceptance).
     * When AI_PROVIDER=openai and acceptance is off, commercial must be true
     * after owner authorize — otherwise openai boot/use fails closed.
     */
    AI_COMMERCIAL_MODE: boolFromEnv.default(false),
    AI_COMMERCIAL_MAX_REQUESTS_PER_DAY: z.coerce.number().int().min(1).max(10_000).default(100),
    AI_COMMERCIAL_MAX_SPEND_USD_PER_DAY: z.coerce.number().positive().max(10_000).default(50),
    PAYMENT_PROVIDER: z.enum(["mock", "korapay"]).default("mock"),
    KORAPAY_SECRET_KEY: z.string().min(8).optional(),
    KORAPAY_PUBLIC_KEY: z.string().min(8).optional(),
    KORAPAY_BASE_URL: z.string().url().default("https://api.korapay.com"),
    BILLING_WEBHOOK_BASE_URL: z.string().url().optional(),
    /**
     * When true, Korapay Direct Debit mandate renewals may run.
     * Default false — merchant capability + owner authorize required before prod flip.
     */
    OS_DIRECT_DEBIT_ENABLED: boolFromEnv.default(false),
    /**
     * When unset: API docs enabled outside production, disabled in production.
     * Set explicitly to force enable/disable in any environment.
     */
    ENABLE_API_DOCS: z
      .union([z.boolean(), z.enum(["true", "false", "1", "0"])])
      .optional()
      .transform((value) => {
        if (value === undefined) return undefined;
        return value === true || value === "true" || value === "1";
      }),
    /** Invitation-only pilot mode (documentation + production registration defaults). */
    PILOT_MODE: boolFromEnv.default(false),
    /** Self-serve /auth/register. Defaults true so staging/dev stay usable; set false for pilot. */
    PUBLIC_REGISTRATION_ENABLED: boolFromEnv.default(true),
    /** When set, /auth/register requires matching inviteCode (org invitations still work). */
    PILOT_INVITE_CODE: z.string().min(1).max(128).optional(),
    PILOT_MAX_ORGANIZATIONS: z.coerce.number().int().min(1).max(100_000).optional(),
    PILOT_MAX_USERS: z.coerce.number().int().min(1).max(1_000_000).optional(),
    EMERGENCY_DISABLE_CHECKOUT: boolFromEnv.default(false),
    EMERGENCY_DISABLE_UPLOADS: boolFromEnv.default(false),
    /**
     * Timed pilot upload window (A12-A2-U). Default false.
     * EMERGENCY_DISABLE_UPLOADS always takes precedence.
     * When true, only PILOT_UPLOAD_ORG_ID may initiate uploads before PILOT_UPLOAD_EXPIRES_AT.
     */
    PILOT_UPLOAD_ENABLED: boolFromEnv.default(false),
    PILOT_UPLOAD_ORG_ID: z.string().uuid().optional(),
    PILOT_UPLOAD_EXPIRES_AT: z.string().datetime().optional(),
    /**
     * When set, GET /api/v1/ops/status requires matching X-Ops-Token (or Bearer).
     * Unset keeps staging scrapers working with the non-secret payload only.
     * Creating pilot bootstrap invitations always requires this token to be set.
     */
    OPS_STATUS_TOKEN: z.string().min(16).max(256).optional(),
    /** TTL for ops-issued pilot bootstrap invitations (hours). */
    PILOT_BOOTSTRAP_INVITE_TTL_HOURS: z.coerce.number().int().min(1).max(168).default(72),
    /**
     * A12 live-pilot probe checkout. Default false.
     * When true (and emergency checkout is off), only the allowlisted org/report
     * may charge the hidden ₦100 probe price; public XRAY_PRO checkout is locked.
     */
    LIVE_PILOT_ENABLED: boolFromEnv.default(false),
    LIVE_PILOT_EXPIRES_AT: z.string().datetime().optional(),
    LIVE_PILOT_ORG_ID: z.string().uuid().optional(),
    LIVE_PILOT_REPORT_ID: z.string().uuid().optional(),
    LIVE_PILOT_MAX_SUCCESSES: z.coerce.number().int().min(1).max(10).default(1),
    /**
     * M12-G restricted synthetic entitlement ops. Default false.
     * When true: OPS_STATUS_TOKEN + confirmation secret + allowlisted org IDs required.
     * Issues MANUAL `xray.report_generate` only — never payments.
     */
    SYNTHETIC_ENTITLEMENT_ENABLED: boolFromEnv.default(false),
    /** Comma-separated organization UUIDs allowed to receive test grants. */
    SYNTHETIC_ENTITLEMENT_ORG_IDS: z.string().optional(),
    /** Optional wall-clock end for the feature window (ISO-8601). */
    SYNTHETIC_ENTITLEMENT_EXPIRES_AT: z.string().datetime().optional(),
    /** Default grant TTL hours (1–24). */
    SYNTHETIC_ENTITLEMENT_DEFAULT_TTL_HOURS: z.coerce.number().int().min(1).max(24).default(2),
    /**
     * Second operator secret (independent of OPS_STATUS_TOKEN).
     * Required in header X-Synthetic-Entitlement-Confirmation when issuing/revoking.
     */
    SYNTHETIC_ENTITLEMENT_CONFIRMATION_TOKEN: z.string().min(16).max(256).optional(),
  })
  .superRefine((env, ctx) => {
    // Prefer APP_ENV when set so Railway staging can use NODE_ENV=production runtime
    // optimizations without applying live-payment rules.
    const appEnv =
      env.APP_ENV ?? (env.NODE_ENV === "production" ? "production" : env.NODE_ENV);
    const isProduction = appEnv === "production";
    const isStaging = appEnv === "staging";
    const isDeployed = isProduction || isStaging;

    if (isProduction && env.AUTH_THROTTLE_DISABLED) {
      ctx.addIssue({
        code: "custom",
        path: ["AUTH_THROTTLE_DISABLED"],
        message: "AUTH_THROTTLE_DISABLED cannot be enabled in production",
      });
    }
    if (isDeployed && env.DOCUMENT_SCANNER_DRIVER === "mock") {
      ctx.addIssue({
        code: "custom",
        path: ["DOCUMENT_SCANNER_DRIVER"],
        message: "DOCUMENT_SCANNER_DRIVER=mock is forbidden in staging/production",
      });
    }
    if (
      isDeployed &&
      (env.DOCUMENT_STORAGE_DRIVER === "filesystem" || env.DOCUMENT_STORAGE_DRIVER === "memory")
    ) {
      ctx.addIssue({
        code: "custom",
        path: ["DOCUMENT_STORAGE_DRIVER"],
        message:
          "DOCUMENT_STORAGE_DRIVER must be s3 in staging/production (ephemeral FS forbidden)",
      });
    }
    if (isDeployed && env.MAIL_DRIVER === "dev") {
      ctx.addIssue({
        code: "custom",
        path: ["MAIL_DRIVER"],
        message: "MAIL_DRIVER=dev is forbidden in staging/production",
      });
    }
    if (appEnv === "production" && env.MAIL_DRIVER === "mock") {
      ctx.addIssue({
        code: "custom",
        path: ["MAIL_DRIVER"],
        message: "MAIL_DRIVER=mock is forbidden in production (staging rehearsal only)",
      });
    }
    if (env.MAIL_DRIVER === "mock") {
      const fromAddress = env.MAIL_FROM_ADDRESS?.trim() ?? "";
      if (!fromAddress || !fromAddress.includes("@")) {
        ctx.addIssue({
          code: "custom",
          path: ["MAIL_FROM_ADDRESS"],
          message: "MAIL_FROM_ADDRESS is required when MAIL_DRIVER=mock",
        });
      }
    }
    if (env.MAIL_DRIVER === "smtp") {
      ctx.addIssue({
        code: "custom",
        path: ["MAIL_DRIVER"],
        message:
          "MAIL_DRIVER=smtp is not supported: no SMTP adapter is configured. Use MAIL_DRIVER=resend, MAIL_DRIVER=mock (staging), or MAIL_DRIVER=dev (local)",
      });
    }
    if (env.MAIL_DRIVER === "resend") {
      const apiKey = env.RESEND_API_KEY?.trim() ?? "";
      const fromAddress = env.MAIL_FROM_ADDRESS?.trim() ?? "";
      if (!apiKey || apiKey.includes("replace-with") || apiKey.length < 8) {
        ctx.addIssue({
          code: "custom",
          path: ["RESEND_API_KEY"],
          message: "RESEND_API_KEY is required when MAIL_DRIVER=resend",
        });
      }
      if (!fromAddress || fromAddress.includes("replace-with") || !fromAddress.includes("@")) {
        ctx.addIssue({
          code: "custom",
          path: ["MAIL_FROM_ADDRESS"],
          message: "MAIL_FROM_ADDRESS is required when MAIL_DRIVER=resend",
        });
      }
    }
    if (isDeployed && env.COOKIE_SECURE === false) {
      ctx.addIssue({
        code: "custom",
        path: ["COOKIE_SECURE"],
        message: "COOKIE_SECURE=false is forbidden in staging/production",
      });
    }
    if (isDeployed && !env.APP_ORIGIN.startsWith("https://")) {
      ctx.addIssue({
        code: "custom",
        path: ["APP_ORIGIN"],
        message: "APP_ORIGIN must be https in staging/production",
      });
    }
    if (isDeployed && env.CSRF_SECRET.includes("replace-with")) {
      ctx.addIssue({
        code: "custom",
        path: ["CSRF_SECRET"],
        message: "CSRF_SECRET placeholder is forbidden in staging/production",
      });
    }
    if (isDeployed && env.REDIS_PASSWORD.includes("replace-with")) {
      ctx.addIssue({
        code: "custom",
        path: ["REDIS_PASSWORD"],
        message: "REDIS_PASSWORD placeholder is forbidden in staging/production",
      });
    }
    if (env.DOCUMENT_STORAGE_DRIVER === "s3") {
      if (!env.S3_ENDPOINT || !env.S3_ACCESS_KEY_ID || !env.S3_SECRET_ACCESS_KEY) {
        ctx.addIssue({
          code: "custom",
          path: ["S3_ENDPOINT"],
          message: "S3 endpoint and credentials are required when DOCUMENT_STORAGE_DRIVER=s3",
        });
      }
      if (
        isDeployed &&
        env.S3_ENDPOINT?.startsWith("http://") &&
        !env.S3_ENDPOINT.includes("127.0.0.1")
      ) {
        ctx.addIssue({
          code: "custom",
          path: ["S3_ENDPOINT"],
          message: "S3_ENDPOINT must use https in staging/production (except local loopback)",
        });
      }
    }
    if (env.AI_PROVIDER === "openai") {
      if (!env.OPENAI_API_KEY || !env.OPENAI_MODEL) {
        ctx.addIssue({
          code: "custom",
          path: ["OPENAI_API_KEY"],
          message: "OPENAI_API_KEY and OPENAI_MODEL are required when AI_PROVIDER=openai",
        });
      }
      if (!env.AI_ACCEPTANCE_MODE && !env.AI_COMMERCIAL_MODE) {
        ctx.addIssue({
          code: "custom",
          path: ["AI_COMMERCIAL_MODE"],
          message:
            "AI_ACCEPTANCE_MODE=true (rehearsal) or AI_COMMERCIAL_MODE=true (owner-authorized commercial) is required when AI_PROVIDER=openai",
        });
      }
      if (env.AI_ACCEPTANCE_MODE && env.AI_COMMERCIAL_MODE) {
        ctx.addIssue({
          code: "custom",
          path: ["AI_COMMERCIAL_MODE"],
          message: "AI_ACCEPTANCE_MODE and AI_COMMERCIAL_MODE are mutually exclusive",
        });
      }
    }
    if (env.AI_ACCEPTANCE_MODE) {
      const ids = (env.AI_ACCEPTANCE_DIAGNOSTIC_IDS ?? "")
        .split(",")
        .map((part) => part.trim())
        .filter(Boolean);
      if (ids.length === 0) {
        ctx.addIssue({
          code: "custom",
          path: ["AI_ACCEPTANCE_DIAGNOSTIC_IDS"],
          message:
            "AI_ACCEPTANCE_DIAGNOSTIC_IDS must list at least one synthetic diagnostic UUID when AI_ACCEPTANCE_MODE=true",
        });
      }
      if (env.OPENAI_MODEL && env.OPENAI_MODEL !== "gpt-4o-mini") {
        ctx.addIssue({
          code: "custom",
          path: ["OPENAI_MODEL"],
          message: "AI acceptance mode allowlists only OPENAI_MODEL=gpt-4o-mini",
        });
      }
      // Acceptance mode must not silently expand retry budget past the 3-call cap.
      if (env.AI_MAX_RETRIES > 2) {
        ctx.addIssue({
          code: "custom",
          path: ["AI_MAX_RETRIES"],
          message: "AI_MAX_RETRIES must be <= 2 when AI_ACCEPTANCE_MODE=true (max 3 provider attempts)",
        });
      }
    }
    if (env.PAYMENT_PROVIDER === "korapay" && !env.KORAPAY_SECRET_KEY) {
      ctx.addIssue({
        code: "custom",
        path: ["KORAPAY_SECRET_KEY"],
        message: "KORAPAY_SECRET_KEY is required when PAYMENT_PROVIDER=korapay",
      });
    }
    if (isProduction && env.PAYMENT_PROVIDER === "mock") {
      ctx.addIssue({
        code: "custom",
        path: ["PAYMENT_PROVIDER"],
        message: "PAYMENT_PROVIDER=mock is forbidden in production",
      });
    }
    if (
      isProduction &&
      env.PAYMENT_PROVIDER === "korapay" &&
      env.KORAPAY_SECRET_KEY?.startsWith("sk_test_")
    ) {
      ctx.addIssue({
        code: "custom",
        path: ["KORAPAY_SECRET_KEY"],
        message: "sk_test_ keys are forbidden in production; use sk_live_ after KYC activation",
      });
    }
    if (isStaging && env.KORAPAY_SECRET_KEY?.startsWith("sk_live_")) {
      ctx.addIssue({
        code: "custom",
        path: ["KORAPAY_SECRET_KEY"],
        message: "sk_live_ keys are forbidden in staging; use sk_test_",
      });
    }
    if (isProduction && env.PILOT_MODE && env.PUBLIC_REGISTRATION_ENABLED) {
      ctx.addIssue({
        code: "custom",
        path: ["PUBLIC_REGISTRATION_ENABLED"],
        message:
          "PUBLIC_REGISTRATION_ENABLED must be false when PILOT_MODE=true in production (invitation-only pilot)",
      });
    }
    if (env.PILOT_UPLOAD_ENABLED) {
      if (!env.PILOT_UPLOAD_ORG_ID) {
        ctx.addIssue({
          code: "custom",
          path: ["PILOT_UPLOAD_ORG_ID"],
          message: "PILOT_UPLOAD_ORG_ID is required when PILOT_UPLOAD_ENABLED=true",
        });
      }
      if (!env.PILOT_UPLOAD_EXPIRES_AT) {
        ctx.addIssue({
          code: "custom",
          path: ["PILOT_UPLOAD_EXPIRES_AT"],
          message: "PILOT_UPLOAD_EXPIRES_AT is required when PILOT_UPLOAD_ENABLED=true",
        });
      } else {
        const expiresAt = new Date(env.PILOT_UPLOAD_EXPIRES_AT);
        if (Number.isNaN(expiresAt.getTime())) {
          ctx.addIssue({
            code: "custom",
            path: ["PILOT_UPLOAD_EXPIRES_AT"],
            message: "PILOT_UPLOAD_EXPIRES_AT must be a valid ISO-8601 timestamp",
          });
        }
      }
    }
    // Restricted pilot: open uploads require a timed single-org allowlist.
    // Commercial mode (PILOT_MODE=false) may leave uploads open without allowlist.
    if (
      isProduction &&
      env.PILOT_MODE &&
      !env.EMERGENCY_DISABLE_UPLOADS &&
      !env.PILOT_UPLOAD_ENABLED
    ) {
      ctx.addIssue({
        code: "custom",
        path: ["PILOT_UPLOAD_ENABLED"],
        message:
          "PILOT_UPLOAD_ENABLED must be true when EMERGENCY_DISABLE_UPLOADS=false in production while PILOT_MODE=true (timed org allowlist required)",
      });
    }
    if (env.SYNTHETIC_ENTITLEMENT_ENABLED) {
      if (!env.OPS_STATUS_TOKEN) {
        ctx.addIssue({
          code: "custom",
          path: ["OPS_STATUS_TOKEN"],
          message: "OPS_STATUS_TOKEN is required when SYNTHETIC_ENTITLEMENT_ENABLED=true",
        });
      }
      if (!env.SYNTHETIC_ENTITLEMENT_CONFIRMATION_TOKEN) {
        ctx.addIssue({
          code: "custom",
          path: ["SYNTHETIC_ENTITLEMENT_CONFIRMATION_TOKEN"],
          message:
            "SYNTHETIC_ENTITLEMENT_CONFIRMATION_TOKEN is required when SYNTHETIC_ENTITLEMENT_ENABLED=true",
        });
      }
      const orgIds = (env.SYNTHETIC_ENTITLEMENT_ORG_IDS ?? "")
        .split(",")
        .map((part) => part.trim())
        .filter(Boolean);
      if (orgIds.length === 0) {
        ctx.addIssue({
          code: "custom",
          path: ["SYNTHETIC_ENTITLEMENT_ORG_IDS"],
          message:
            "SYNTHETIC_ENTITLEMENT_ORG_IDS must list at least one UUID when SYNTHETIC_ENTITLEMENT_ENABLED=true",
        });
      } else {
        for (const id of orgIds) {
          if (!z.string().uuid().safeParse(id).success) {
            ctx.addIssue({
              code: "custom",
              path: ["SYNTHETIC_ENTITLEMENT_ORG_IDS"],
              message: `Invalid organization UUID in SYNTHETIC_ENTITLEMENT_ORG_IDS: ${id}`,
            });
          }
        }
      }
      if (env.SYNTHETIC_ENTITLEMENT_EXPIRES_AT) {
        const expiresAt = new Date(env.SYNTHETIC_ENTITLEMENT_EXPIRES_AT);
        if (Number.isNaN(expiresAt.getTime())) {
          ctx.addIssue({
            code: "custom",
            path: ["SYNTHETIC_ENTITLEMENT_EXPIRES_AT"],
            message: "SYNTHETIC_ENTITLEMENT_EXPIRES_AT must be a valid ISO-8601 timestamp",
          });
        }
      }
    }
  });

export type ApiEnv = z.infer<typeof apiEnvSchema>;

export type AppEnvName = "development" | "test" | "staging" | "production";

export function resolveAppEnv(
  env: Pick<ApiEnv, "NODE_ENV"> & Partial<Pick<ApiEnv, "APP_ENV">>,
): AppEnvName {
  if (env.APP_ENV) return env.APP_ENV;
  return env.NODE_ENV === "production" ? "production" : env.NODE_ENV;
}

/** Swagger/OpenAPI UI: off in production unless ENABLE_API_DOCS=true. */
export function resolveEnableApiDocs(
  env: Pick<ApiEnv, "NODE_ENV"> &
    Partial<Pick<ApiEnv, "APP_ENV" | "ENABLE_API_DOCS">>,
): boolean {
  if (env.ENABLE_API_DOCS != null) return env.ENABLE_API_DOCS;
  return resolveAppEnv({
    APP_ENV: env.APP_ENV,
    NODE_ENV: env.NODE_ENV,
  }) !== "production";
}

export function parseApiEnv(source: unknown): ApiEnv {
  const parsed = apiEnvSchema.safeParse(source);
  if (!parsed.success) {
    const details = parsed.error.issues
      .map((issue) => `${issue.path.join(".") || "(root)"}: ${issue.message}`)
      .join("\n");
    throw new Error(`Invalid API environment\n${details}`);
  }
  return parsed.data;
}

/** Effective cookie Secure flag (production defaults to true). */
export function resolveCookieSecure(env: Pick<ApiEnv, "NODE_ENV" | "COOKIE_SECURE">): boolean {
  if (env.COOKIE_SECURE != null) return env.COOKIE_SECURE;
  return env.NODE_ENV === "production";
}
