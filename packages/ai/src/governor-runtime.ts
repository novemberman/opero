import { interpretWithAcceptanceGuard } from "./acceptance-guard.js";
import {
  MemoryAcceptanceBudgetStore,
  parseAcceptanceBudgetConfig,
  assertAcceptanceConfigValid,
} from "./acceptance-budget.js";

/**
 * Fail-closed probe that the compiled `@opero/ai` runtime actually exports the
 * live-AI cost governor. Catches stale images / incomplete package builds where
 * source may mention acceptance controls but dist omits them.
 */
export function assertLiveAiGovernorRuntimeAvailable(): void {
  if (typeof interpretWithAcceptanceGuard !== "function") {
    throw new Error(
      "AI cost governor missing: interpretWithAcceptanceGuard is not available in @opero/ai runtime",
    );
  }
  if (typeof parseAcceptanceBudgetConfig !== "function") {
    throw new Error(
      "AI cost governor missing: parseAcceptanceBudgetConfig is not available in @opero/ai runtime",
    );
  }
  if (typeof MemoryAcceptanceBudgetStore !== "function") {
    throw new Error(
      "AI cost governor missing: MemoryAcceptanceBudgetStore is not available in @opero/ai runtime",
    );
  }
  // Touch the symbols so tree-shaking cannot drop them from a barrel that only
  // type-checks against acceptance types.
  void assertAcceptanceConfigValid;
}

/**
 * Live OpenAI (non-mock) must never run outside acceptance mode. Mock may still
 * run ungoverned for ordinary product paths.
 */
export function liveOpenAiRequiresAcceptanceGovernor(provider: string | undefined): boolean {
  return (provider ?? "mock").trim().toLowerCase() === "openai";
}
