import { z } from "zod";

const boolFromEnv = z
  .union([z.boolean(), z.enum(["true", "false", "1", "0"])])
  .default(false)
  .transform((value) => value === true || value === "true" || value === "1");

export const workerEnvSchema = z
  .object({
    NODE_ENV: z.enum(["development", "test", "production"]).default("development"),
    APP_ENV: z.enum(["development", "test", "staging", "production"]).optional(),
    APP_VERSION: z.string().min(1).optional(),
    /** Public web origin for renewal deep-links in reminder emails. */
    APP_ORIGIN: z.string().url().default("https://opero.africa"),
    /**
     * When true, Korapay Direct Debit mandate renewals may run.
     * Default false — merchant capability + owner authorize required.
     */
    OS_DIRECT_DEBIT_ENABLED: boolFromEnv.default(false),
    LOG_LEVEL: z.enum(["fatal", "error", "warn", "info", "debug", "trace"]).default("info"),
    REDIS_HOST: z.string().min(1).default("127.0.0.1"),
    REDIS_PORT: z.coerce.number().int().min(1).max(65535).default(63799),
    REDIS_PASSWORD: z.string().min(1),
    DATABASE_URL: z.string().min(1),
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
    S3_REPORTS_BUCKET: z.string().min(1).optional(),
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
    AI_ACCEPTANCE_MODE: boolFromEnv.default(false),
    AI_ACCEPTANCE_DIAGNOSTIC_IDS: z.string().optional(),
    AI_ACCEPTANCE_MAX_PROVIDER_REQUESTS: z.coerce.number().int().min(1).max(3).default(3),
    AI_ACCEPTANCE_MAX_SPEND_USD: z.coerce.number().positive().max(5).default(5),
    AI_ACCEPTANCE_MAX_INPUT_TOKENS: z.coerce.number().int().min(100).max(128_000).default(12_000),
    AI_ACCEPTANCE_MAX_OUTPUT_TOKENS: z.coerce.number().int().min(1).max(16_384).default(4_000),
    AI_COMMERCIAL_MODE: boolFromEnv.default(false),
    AI_COMMERCIAL_MAX_REQUESTS_PER_DAY: z.coerce.number().int().min(1).max(10_000).default(100),
    AI_COMMERCIAL_MAX_SPEND_USD_PER_DAY: z.coerce.number().positive().max(10_000).default(50),
    /** `mock` is staging-safe filesystem sink; forbidden in production. Never calls Resend. */
    MAIL_DRIVER: z.enum(["dev", "smtp", "resend", "mock"]).default("dev"),
    MAIL_DIR: z.string().min(1).default(".data/mail"),
    MAIL_FROM_ADDRESS: z.string().min(3).optional(),
    MAIL_TIMEOUT_MS: z.coerce.number().int().min(1000).max(120_000).default(15_000),
    RESEND_API_KEY: z.string().optional(),
    EMAIL_RETENTION_DAYS: z.coerce.number().int().min(1).max(3650).default(90),
    EMAIL_PURGE_ENABLED: boolFromEnv.default(true),
    EMAIL_PURGE_BATCH_SIZE: z.coerce.number().int().min(1).max(500).default(100),
    EMAIL_PURGE_INTERVAL_MS: z.coerce.number().int().min(60_000).max(86_400_000).default(3_600_000),
  })
  .superRefine((env, ctx) => {
    const appEnv =
      env.APP_ENV ?? (env.NODE_ENV === "production" ? "production" : env.NODE_ENV);
    const isDeployed = appEnv === "production" || appEnv === "staging";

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
      if (!env.MAIL_FROM_ADDRESS?.trim() || !env.MAIL_FROM_ADDRESS.includes("@")) {
        ctx.addIssue({
          code: "custom",
          path: ["MAIL_FROM_ADDRESS"],
          message: "MAIL_FROM_ADDRESS is required when MAIL_DRIVER=mock",
        });
      }
    }
    if (env.MAIL_DRIVER === "resend") {
      if (!env.RESEND_API_KEY?.trim() || !env.MAIL_FROM_ADDRESS?.trim()) {
        ctx.addIssue({
          code: "custom",
          path: ["RESEND_API_KEY"],
          message: "RESEND_API_KEY and MAIL_FROM_ADDRESS are required when MAIL_DRIVER=resend",
        });
      }
    }
    if (env.MAIL_DRIVER === "smtp") {
      ctx.addIssue({
        code: "custom",
        path: ["MAIL_DRIVER"],
        message: "MAIL_DRIVER=smtp is not supported in worker",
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
        message: "DOCUMENT_STORAGE_DRIVER must be s3 in staging/production (ephemeral FS forbidden)",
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
    }
    if (env.AI_PROVIDER === "openai") {
      if (!env.OPENAI_API_KEY || !env.OPENAI_MODEL) {
        ctx.addIssue({
          code: "custom",
          path: ["OPENAI_API_KEY"],
          message: "OPENAI_API_KEY and OPENAI_MODEL are required when AI_PROVIDER=openai",
        });
      }
      // Live OpenAI is acceptance-only — no ungoverned production/rehearsal path.
      if (!env.AI_ACCEPTANCE_MODE) {
        ctx.addIssue({
          code: "custom",
          path: ["AI_ACCEPTANCE_MODE"],
          message: "AI_ACCEPTANCE_MODE=true is required when AI_PROVIDER=openai (cost governor)",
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
      if (env.AI_MAX_RETRIES > 2) {
        ctx.addIssue({
          code: "custom",
          path: ["AI_MAX_RETRIES"],
          message: "AI_MAX_RETRIES must be <= 2 when AI_ACCEPTANCE_MODE=true (max 3 provider attempts)",
        });
      }
    }
    if (isDeployed && env.REDIS_PASSWORD.includes("replace-with")) {
      ctx.addIssue({
        code: "custom",
        path: ["REDIS_PASSWORD"],
        message: "REDIS_PASSWORD placeholder is forbidden in staging/production",
      });
    }
  });

export type WorkerEnv = z.infer<typeof workerEnvSchema>;

export function parseWorkerEnv(source: unknown): WorkerEnv {
  const parsed = workerEnvSchema.safeParse(source);
  if (!parsed.success) {
    const details = parsed.error.issues
      .map((issue) => `${issue.path.join(".") || "(root)"}: ${issue.message}`)
      .join("\n");
    throw new Error(`Invalid worker environment\n${details}`);
  }
  return parsed.data;
}
