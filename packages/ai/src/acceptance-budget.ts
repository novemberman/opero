import { buildMessages } from "./prompt.js";
import type { AiInterpretationContext, AiTokenUsage } from "./types.js";

/** Hard allowlist — no other live model may be used in acceptance mode. */
export const AI_ACCEPTANCE_ALLOWED_MODELS = ["gpt-4o-mini"] as const;
export type AiAcceptanceAllowedModel = (typeof AI_ACCEPTANCE_ALLOWED_MODELS)[number];

/**
 * Published standard list prices (USD per 1M tokens) for allowlisted models.
 * Unknown models fail closed — there is no automatic upgrade path.
 */
export const AI_ACCEPTANCE_MODEL_PRICES_USD_PER_MTOK: Record<
  AiAcceptanceAllowedModel,
  { input: number; output: number }
> = {
  "gpt-4o-mini": { input: 0.15, output: 0.6 },
};

export const AI_ACCEPTANCE_DEFAULTS = {
  maxProviderRequests: 3,
  maxSpendUsd: 5,
  maxInputTokens: 12_000,
  /** Reserved estimate when the provider has not yet returned usage. */
  maxOutputTokens: 4_000,
} as const;

/** Integer micro-USD (1 USD = 1_000_000) avoids float drift in reservations. */
export type MicroUsd = number;

export type AcceptanceBudgetConfig = {
  enabled: boolean;
  maxProviderRequests: number;
  maxSpendUsd: number;
  maxInputTokens: number;
  maxOutputTokens: number;
  /** Comma-separated UUIDs parsed into this list. Empty when mode off. */
  allowedDiagnosticIds: string[];
};

export type AcceptanceReservationRequest = {
  organizationId: string;
  diagnosticRunId: string;
  aiInterpretationRunId: string;
  model: string;
  estimatedInputTokens: number;
  estimatedOutputTokens: number;
};

export type AcceptanceReservation =
  | {
      ok: true;
      callId: string;
      estimatedCostMicroUsd: MicroUsd;
      estimatedInputTokens: number;
      estimatedOutputTokens: number;
    }
  | { ok: false; code: string; message: string };

export type AcceptanceSettleInput = {
  callId: string;
  usage: AiTokenUsage | null;
  errorCode?: string | null;
};

export interface AcceptanceBudgetStore {
  /** Atomically reserve one provider call against request + spend caps. */
  reserve(input: AcceptanceReservationRequest & { estimatedCostMicroUsd: MicroUsd }): Promise<AcceptanceReservation>;
  /** Reconcile after the provider returns (or fails). */
  settle(input: AcceptanceSettleInput & { actualCostMicroUsd: MicroUsd | null }): Promise<void>;
  /** Active RESERVED + SETTLED request count (for tests / diagnostics). */
  countConsumedRequests(): Promise<number>;
  /** Sum of settled actual costs + reserved estimates still open. */
  sumOutstandingMicroUsd(): Promise<MicroUsd>;
}

export function isAcceptanceAllowedModel(model: string): model is AiAcceptanceAllowedModel {
  return (AI_ACCEPTANCE_ALLOWED_MODELS as readonly string[]).includes(model);
}

/**
 * Maps dated OpenAI snapshot ids (e.g. `gpt-4o-mini-2024-07-18`) back to the
 * allowlisted family id used for acceptance pricing and config checks.
 */
export function normalizeAcceptanceModelId(model: string): AiAcceptanceAllowedModel | null {
  const trimmed = model.trim();
  if (isAcceptanceAllowedModel(trimmed)) return trimmed;
  for (const allowed of AI_ACCEPTANCE_ALLOWED_MODELS) {
    if (trimmed.startsWith(`${allowed}-`)) return allowed;
  }
  return null;
}

export function priceForAcceptanceModel(
  model: string,
): { input: number; output: number } | null {
  const normalized = normalizeAcceptanceModelId(model);
  if (!normalized) return null;
  return AI_ACCEPTANCE_MODEL_PRICES_USD_PER_MTOK[normalized];
}

export function usdToMicro(usd: number): MicroUsd {
  return Math.round(usd * 1_000_000);
}

export function estimateCostMicroUsd(
  model: string,
  inputTokens: number,
  outputTokens: number,
): MicroUsd | null {
  const price = priceForAcceptanceModel(model);
  if (!price) return null;
  const usd =
    (inputTokens / 1_000_000) * price.input + (outputTokens / 1_000_000) * price.output;
  return usdToMicro(usd);
}

/** Rough tokenizer stand-in: ~4 characters per token. Fail closed on empty. */
export function estimateTokensFromText(text: string): number {
  if (!text) return 0;
  return Math.max(1, Math.ceil(text.length / 4));
}

export function estimateInputTokensForContext(context: AiInterpretationContext): number {
  const messages = buildMessages(context);
  const packed = messages.map((m) => m.content).join("\n");
  return estimateTokensFromText(packed);
}

export function parseAcceptanceBudgetConfig(env: Record<string, string | undefined>): AcceptanceBudgetConfig {
  const enabled =
    env.AI_ACCEPTANCE_MODE === "true" ||
    env.AI_ACCEPTANCE_MODE === "1" ||
    env.AI_ACCEPTANCE_MODE === "TRUE";

  const allowedDiagnosticIds = (env.AI_ACCEPTANCE_DIAGNOSTIC_IDS ?? "")
    .split(",")
    .map((part) => part.trim())
    .filter(Boolean);

  const maxProviderRequests = env.AI_ACCEPTANCE_MAX_PROVIDER_REQUESTS
    ? Number(env.AI_ACCEPTANCE_MAX_PROVIDER_REQUESTS)
    : AI_ACCEPTANCE_DEFAULTS.maxProviderRequests;
  const maxSpendUsd = env.AI_ACCEPTANCE_MAX_SPEND_USD
    ? Number(env.AI_ACCEPTANCE_MAX_SPEND_USD)
    : AI_ACCEPTANCE_DEFAULTS.maxSpendUsd;
  const maxInputTokens = env.AI_ACCEPTANCE_MAX_INPUT_TOKENS
    ? Number(env.AI_ACCEPTANCE_MAX_INPUT_TOKENS)
    : AI_ACCEPTANCE_DEFAULTS.maxInputTokens;
  const maxOutputTokens = env.AI_ACCEPTANCE_MAX_OUTPUT_TOKENS
    ? Number(env.AI_ACCEPTANCE_MAX_OUTPUT_TOKENS)
    : AI_ACCEPTANCE_DEFAULTS.maxOutputTokens;

  return {
    enabled,
    maxProviderRequests,
    maxSpendUsd,
    maxInputTokens,
    maxOutputTokens,
    allowedDiagnosticIds,
  };
}

export function assertAcceptanceConfigValid(config: AcceptanceBudgetConfig): string | null {
  if (!config.enabled) return null;
  if (!Number.isFinite(config.maxProviderRequests) || config.maxProviderRequests < 1) {
    return "AI_ACCEPTANCE_MAX_PROVIDER_REQUESTS must be a positive integer";
  }
  if (!Number.isFinite(config.maxSpendUsd) || config.maxSpendUsd <= 0) {
    return "AI_ACCEPTANCE_MAX_SPEND_USD must be a positive number";
  }
  if (!Number.isFinite(config.maxInputTokens) || config.maxInputTokens < 1) {
    return "AI_ACCEPTANCE_MAX_INPUT_TOKENS must be a positive integer";
  }
  if (!Number.isFinite(config.maxOutputTokens) || config.maxOutputTokens < 1) {
    return "AI_ACCEPTANCE_MAX_OUTPUT_TOKENS must be a positive integer";
  }
  if (config.allowedDiagnosticIds.length === 0) {
    return "AI_ACCEPTANCE_DIAGNOSTIC_IDS must list at least one synthetic diagnostic UUID";
  }
  for (const id of config.allowedDiagnosticIds) {
    if (
      !/^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(id)
    ) {
      return `Invalid diagnostic UUID in AI_ACCEPTANCE_DIAGNOSTIC_IDS: ${id}`;
    }
  }
  return null;
}

export function validateAcceptancePreflight(input: {
  config: AcceptanceBudgetConfig;
  model: string | null | undefined;
  diagnosticRunId: string;
  estimatedInputTokens: number;
}): { ok: true } | { ok: false; code: string; message: string } {
  const cfgError = assertAcceptanceConfigValid(input.config);
  if (cfgError) {
    return { ok: false, code: "AI_ACCEPTANCE_MISCONFIGURED", message: cfgError };
  }
  if (!input.config.enabled) return { ok: true };

  if (!input.model || !isAcceptanceAllowedModel(input.model)) {
    return {
      ok: false,
      code: "AI_ACCEPTANCE_MODEL_DENIED",
      message: `Model is not allowlisted for AI acceptance mode (allowed: ${AI_ACCEPTANCE_ALLOWED_MODELS.join(", ")})`,
    };
  }
  if (!priceForAcceptanceModel(input.model)) {
    return {
      ok: false,
      code: "AI_ACCEPTANCE_PRICE_UNKNOWN",
      message: "No acceptance price table entry for the selected model",
    };
  }
  if (!input.config.allowedDiagnosticIds.includes(input.diagnosticRunId)) {
    return {
      ok: false,
      code: "AI_ACCEPTANCE_DIAGNOSTIC_DENIED",
      message: "Diagnostic run is not on the synthetic AI acceptance allowlist",
    };
  }
  if (input.estimatedInputTokens > input.config.maxInputTokens) {
    return {
      ok: false,
      code: "AI_ACCEPTANCE_INPUT_TOO_LARGE",
      message: `Estimated input tokens ${input.estimatedInputTokens} exceed cap ${input.config.maxInputTokens}`,
    };
  }
  return { ok: true };
}

type MemoryRow = {
  id: string;
  organizationId: string;
  diagnosticRunId: string;
  aiInterpretationRunId: string;
  status: "RESERVED" | "SETTLED" | "RELEASED";
  model: string;
  estimatedInputTokens: number;
  estimatedOutputTokens: number;
  estimatedCostMicroUsd: number;
  actualInputTokens: number | null;
  actualOutputTokens: number | null;
  actualCostMicroUsd: number | null;
  errorCode: string | null;
};

/**
 * Process-local store with a mutex. Suitable for unit tests and single-process
 * isolated acceptance runs. Production/rehearsal should use the Prisma store.
 */
export class MemoryAcceptanceBudgetStore implements AcceptanceBudgetStore {
  private readonly rows: MemoryRow[] = [];
  private chain: Promise<unknown> = Promise.resolve();
  private readonly maxRequests: number;
  private readonly maxSpendMicroUsd: MicroUsd;

  constructor(limits: { maxProviderRequests: number; maxSpendUsd: number }) {
    this.maxRequests = limits.maxProviderRequests;
    this.maxSpendMicroUsd = usdToMicro(limits.maxSpendUsd);
  }

  private enqueue<T>(fn: () => Promise<T>): Promise<T> {
    const run = this.chain.then(fn, fn);
    this.chain = run.then(
      () => undefined,
      () => undefined,
    );
    return run;
  }

  async reserve(
    input: AcceptanceReservationRequest & { estimatedCostMicroUsd: MicroUsd },
  ): Promise<AcceptanceReservation> {
    return this.enqueue(async () => {
      const outstandingRequests = this.rows.filter(
        (row) => row.status === "RESERVED" || row.status === "SETTLED",
      ).length;
      if (outstandingRequests >= this.maxRequests) {
        return {
          ok: false as const,
          code: "AI_ACCEPTANCE_REQUEST_CAP",
          message: `AI acceptance provider request cap (${this.maxRequests}) would be exceeded`,
        };
      }
      const outstandingSpend = this.rows.reduce((sum, row) => {
        if (row.status === "RESERVED") return sum + row.estimatedCostMicroUsd;
        if (row.status === "SETTLED") return sum + (row.actualCostMicroUsd ?? row.estimatedCostMicroUsd);
        return sum;
      }, 0);
      if (outstandingSpend + input.estimatedCostMicroUsd > this.maxSpendMicroUsd) {
        return {
          ok: false as const,
          code: "AI_ACCEPTANCE_SPEND_CAP",
          message: `AI acceptance spend cap would be exceeded`,
        };
      }
      const id = `mem_${this.rows.length + 1}_${Math.random().toString(16).slice(2)}`;
      this.rows.push({
        id,
        organizationId: input.organizationId,
        diagnosticRunId: input.diagnosticRunId,
        aiInterpretationRunId: input.aiInterpretationRunId,
        status: "RESERVED",
        model: input.model,
        estimatedInputTokens: input.estimatedInputTokens,
        estimatedOutputTokens: input.estimatedOutputTokens,
        estimatedCostMicroUsd: input.estimatedCostMicroUsd,
        actualInputTokens: null,
        actualOutputTokens: null,
        actualCostMicroUsd: null,
        errorCode: null,
      });
      return {
        ok: true as const,
        callId: id,
        estimatedCostMicroUsd: input.estimatedCostMicroUsd,
        estimatedInputTokens: input.estimatedInputTokens,
        estimatedOutputTokens: input.estimatedOutputTokens,
      };
    });
  }

  async settle(
    input: AcceptanceSettleInput & { actualCostMicroUsd: MicroUsd | null },
  ): Promise<void> {
    return this.enqueue(async () => {
      const row = this.rows.find((r) => r.id === input.callId);
      if (!row || row.status !== "RESERVED") return;
      if (input.usage && input.actualCostMicroUsd != null) {
        row.status = "SETTLED";
        row.actualInputTokens = input.usage.inputTokens;
        row.actualOutputTokens = input.usage.outputTokens;
        row.actualCostMicroUsd = input.actualCostMicroUsd;
        row.errorCode = input.errorCode ?? null;
      } else if (input.errorCode && input.actualCostMicroUsd == null) {
        // Failed before a billable completion with no usage — still consume the
        // reserved estimate so retries cannot bypass the cap.
        row.status = "SETTLED";
        row.actualInputTokens = row.estimatedInputTokens;
        row.actualOutputTokens = 0;
        row.actualCostMicroUsd = row.estimatedCostMicroUsd;
        row.errorCode = input.errorCode;
      } else {
        row.status = "SETTLED";
        row.actualInputTokens = row.estimatedInputTokens;
        row.actualOutputTokens = row.estimatedOutputTokens;
        row.actualCostMicroUsd = row.estimatedCostMicroUsd;
        row.errorCode = input.errorCode ?? "AI_ACCEPTANCE_USAGE_UNKNOWN";
      }
    });
  }

  async countConsumedRequests(): Promise<number> {
    return this.rows.filter((row) => row.status === "RESERVED" || row.status === "SETTLED").length;
  }

  async sumOutstandingMicroUsd(): Promise<MicroUsd> {
    return this.rows.reduce((sum, row) => {
      if (row.status === "RESERVED") return sum + row.estimatedCostMicroUsd;
      if (row.status === "SETTLED") return sum + (row.actualCostMicroUsd ?? 0);
      return sum;
    }, 0);
  }

  /** Test helper */
  snapshot() {
    return this.rows.map((row) => ({ ...row }));
  }
}
