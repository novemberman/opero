import {
  estimateCostMicroUsd,
  estimateInputTokensForContext,
  type AcceptanceBudgetConfig,
  type AcceptanceBudgetStore,
  type AcceptanceReservation,
  validateAcceptancePreflight,
  usdToMicro,
} from "./acceptance-budget.js";
import { AiProviderError } from "./types.js";
import type {
  AiInterpretationContext,
  AiInterpretationResult,
  AiProviderPort,
  AiTokenUsage,
} from "./types.js";

export type AcceptanceGuardAudit = {
  action: string;
  metadata: Record<string, unknown>;
};

/**
 * Reserves budget, invokes the provider once, reconciles usage, and returns
 * audit metadata. Never logs secrets, raw prompts, or API keys.
 */
export async function interpretWithAcceptanceGuard(input: {
  config: AcceptanceBudgetConfig;
  store: AcceptanceBudgetStore;
  provider: AiProviderPort;
  context: AiInterpretationContext;
  organizationId: string;
  diagnosticRunId: string;
  aiInterpretationRunId: string;
  configuredModel: string;
}): Promise<{
  result: AiInterpretationResult;
  reservation: Extract<AcceptanceReservation, { ok: true }>;
  audits: AcceptanceGuardAudit[];
}> {
  const audits: AcceptanceGuardAudit[] = [];
  const deny = (code: string, message: string): AiProviderErrorWithAcceptanceAudits => {
    audits.push({
      action: "ai.acceptance_provider_call_denied",
      metadata: {
        code,
        configuredModel: input.configuredModel,
        diagnosticRunId: input.diagnosticRunId,
      },
    });
    return attachAcceptanceAudits(new AiProviderError("CONFIG", message), audits);
  };

  const estimatedInputTokens = estimateInputTokensForContext(input.context);
  const preflight = validateAcceptancePreflight({
    config: input.config,
    model: input.configuredModel,
    diagnosticRunId: input.diagnosticRunId,
    estimatedInputTokens,
  });
  if (!preflight.ok) {
    throw deny(preflight.code, preflight.message);
  }

  const estimatedOutputTokens = input.config.maxOutputTokens;
  const estimatedCost = estimateCostMicroUsd(
    input.configuredModel,
    estimatedInputTokens,
    estimatedOutputTokens,
  );
  if (estimatedCost == null) {
    throw deny(
      "AI_ACCEPTANCE_PRICE_UNKNOWN",
      "AI acceptance pricing could not be determined for the configured model",
    );
  }

  const reserved = await input.store.reserve({
    organizationId: input.organizationId,
    diagnosticRunId: input.diagnosticRunId,
    aiInterpretationRunId: input.aiInterpretationRunId,
    model: input.configuredModel,
    estimatedInputTokens,
    estimatedOutputTokens,
    estimatedCostMicroUsd: estimatedCost,
  });
  if (!reserved.ok) {
    throw deny(reserved.code, reserved.message);
  }
  const reservation = reserved;

  audits.push({
    action: "ai.acceptance_provider_call_reserved",
    metadata: {
      callId: reservation.callId,
      model: input.configuredModel,
      estimatedInputTokens: reservation.estimatedInputTokens,
      estimatedOutputTokens: reservation.estimatedOutputTokens,
      estimatedCostMicroUsd: reservation.estimatedCostMicroUsd,
      maxSpendMicroUsd: usdToMicro(input.config.maxSpendUsd),
      maxProviderRequests: input.config.maxProviderRequests,
    },
  });

  try {
    const result = await input.provider.interpret(input.context);

    if (!modelMatchesAllowlist(input.configuredModel, result.model)) {
      // Returned model differs from allowlisted config — fail closed, no upgrade.
      await input.store.settle({
        callId: reservation.callId,
        usage: null,
        actualCostMicroUsd: null,
        errorCode: "AI_ACCEPTANCE_MODEL_SUBSTITUTION",
      });
      audits.push({
        action: "ai.acceptance_provider_call_denied",
        metadata: {
          callId: reservation.callId,
          code: "AI_ACCEPTANCE_MODEL_SUBSTITUTION",
          configuredModel: input.configuredModel,
          // Do not echo arbitrary provider model strings beyond a short marker.
          returnedModelMismatch: true,
        },
      });
      throw attachAcceptanceAudits(
        new AiProviderError(
          "CONFIG",
          "Provider returned a model outside the AI acceptance allowlist",
        ),
        audits,
      );
    }

    const usage = normalizeUsage(result.usage);
    if (!usage) {
      await input.store.settle({
        callId: reservation.callId,
        usage: null,
        actualCostMicroUsd: null,
        errorCode: "AI_ACCEPTANCE_USAGE_UNKNOWN",
      });
      audits.push({
        action: "ai.acceptance_provider_call_failed",
        metadata: {
          callId: reservation.callId,
          code: "AI_ACCEPTANCE_USAGE_UNKNOWN",
        },
      });
      throw attachAcceptanceAudits(
        new AiProviderError(
          "INVALID_RESPONSE",
          "AI provider usage was missing; acceptance mode fail-closed",
        ),
        audits,
      );
    }

    if (usage.outputTokens > input.config.maxOutputTokens) {
      await input.store.settle({
        callId: reservation.callId,
        usage,
        actualCostMicroUsd: estimateCostMicroUsd(
          input.configuredModel,
          usage.inputTokens,
          usage.outputTokens,
        ),
        errorCode: "AI_ACCEPTANCE_OUTPUT_TOO_LARGE",
      });
      audits.push({
        action: "ai.acceptance_provider_call_failed",
        metadata: {
          callId: reservation.callId,
          code: "AI_ACCEPTANCE_OUTPUT_TOO_LARGE",
          outputTokens: usage.outputTokens,
        },
      });
      throw attachAcceptanceAudits(
        new AiProviderError(
          "INVALID_RESPONSE",
          "AI provider output tokens exceeded the acceptance cap",
        ),
        audits,
      );
    }

    const actualCost = estimateCostMicroUsd(
      input.configuredModel,
      usage.inputTokens,
      usage.outputTokens,
    );
    if (actualCost == null) {
      await input.store.settle({
        callId: reservation.callId,
        usage,
        actualCostMicroUsd: null,
        errorCode: "AI_ACCEPTANCE_PRICE_UNKNOWN",
      });
      audits.push({
        action: "ai.acceptance_provider_call_failed",
        metadata: {
          callId: reservation.callId,
          code: "AI_ACCEPTANCE_PRICE_UNKNOWN",
        },
      });
      throw attachAcceptanceAudits(
        new AiProviderError("CONFIG", "AI acceptance pricing could not be reconciled"),
        audits,
      );
    }

    await input.store.settle({
      callId: reservation.callId,
      usage,
      actualCostMicroUsd: actualCost,
      errorCode: null,
    });
    audits.push({
      action: "ai.acceptance_provider_call_settled",
      metadata: {
        callId: reservation.callId,
        inputTokens: usage.inputTokens,
        outputTokens: usage.outputTokens,
        actualCostMicroUsd: actualCost,
      },
    });

    return { result, reservation, audits };
  } catch (error) {
    const code = error instanceof AiProviderError ? error.code : "INVALID_RESPONSE";
    // Avoid double-settle when we already settled above for this attempt.
    // Do not trust acceptanceAudits on a reused provider Error instance from a
    // prior attempt — only the local `audits` / `already` flags are authoritative.
    const already = audits.some(
      (a) =>
        a.action === "ai.acceptance_provider_call_settled" ||
        a.action === "ai.acceptance_provider_call_failed" ||
        a.action === "ai.acceptance_provider_call_denied",
    );
    if (!already) {
      await input.store.settle({
        callId: reservation.callId,
        usage: null,
        actualCostMicroUsd: null,
        errorCode: code,
      });
      audits.push({
        action: "ai.acceptance_provider_call_failed",
        metadata: {
          callId: reservation.callId,
          code,
          // Never attach error.message that might echo upstream bodies.
        },
      });
    }
    const base =
      error instanceof AiProviderError
        ? error
        : new AiProviderError("INVALID_RESPONSE", "AI acceptance provider call failed");
    throw attachAcceptanceAudits(base, audits);
  }
}

export type AiProviderErrorWithAcceptanceAudits = AiProviderError & {
  acceptanceAudits: AcceptanceGuardAudit[];
};

export function acceptanceAuditsFromError(error: unknown): AcceptanceGuardAudit[] {
  if (hasAcceptanceAudits(error)) return error.acceptanceAudits;
  return [];
}

function attachAcceptanceAudits(
  error: AiProviderError,
  audits: AcceptanceGuardAudit[],
): AiProviderErrorWithAcceptanceAudits {
  const enriched = error as AiProviderErrorWithAcceptanceAudits;
  enriched.acceptanceAudits = audits;
  return enriched;
}

function hasAcceptanceAudits(error: unknown): error is AiProviderErrorWithAcceptanceAudits {
  return (
    error instanceof AiProviderError &&
    Array.isArray((error as AiProviderErrorWithAcceptanceAudits).acceptanceAudits)
  );
}

function normalizeUsage(usage: AiTokenUsage | null | undefined): AiTokenUsage | null {
  if (!usage) return null;
  if (
    !Number.isFinite(usage.inputTokens) ||
    !Number.isFinite(usage.outputTokens) ||
    usage.inputTokens < 0 ||
    usage.outputTokens < 0
  ) {
    return null;
  }
  return {
    inputTokens: Math.floor(usage.inputTokens),
    outputTokens: Math.floor(usage.outputTokens),
  };
}

/** Allow exact id or dated snapshot prefix (e.g. gpt-4o-mini-2024-07-18). */
function modelMatchesAllowlist(configured: string, returned: string | null): boolean {
  if (!returned) return true; // provider omitted model — trust configured allowlist check
  if (returned === configured) return true;
  return returned.startsWith(`${configured}-`);
}
