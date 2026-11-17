import { describe, expect, it } from "vitest";
import {
  AI_ACCEPTANCE_DEFAULTS,
  MemoryAcceptanceBudgetStore,
  estimateCostMicroUsd,
  estimateInputTokensForContext,
  parseAcceptanceBudgetConfig,
  priceForAcceptanceModel,
  usdToMicro,
  validateAcceptancePreflight,
} from "./acceptance-budget.js";
import { interpretWithAcceptanceGuard } from "./acceptance-guard.js";
import { buildAiContext } from "./context.js";
import { MockAiProvider } from "./providers/mock.js";
import { factsFixture } from "./test-fixtures.js";
import { AiProviderError } from "./types.js";

const DIAG = "ad64efd5-a29d-4e33-a608-2512d054310d";
const ORG = "6693e901-9051-49bc-82a6-20094835432c";
const AI_RUN = "7623fd63-1111-4111-8111-111111111111";

function acceptanceConfig(overrides: Partial<ReturnType<typeof parseAcceptanceBudgetConfig>> = {}) {
  return {
    enabled: true,
    maxProviderRequests: AI_ACCEPTANCE_DEFAULTS.maxProviderRequests,
    maxSpendUsd: AI_ACCEPTANCE_DEFAULTS.maxSpendUsd,
    maxInputTokens: AI_ACCEPTANCE_DEFAULTS.maxInputTokens,
    maxOutputTokens: AI_ACCEPTANCE_DEFAULTS.maxOutputTokens,
    allowedDiagnosticIds: [DIAG],
    ...overrides,
  };
}

function context() {
  return buildAiContext(factsFixture());
}

function store(limits?: { maxProviderRequests?: number; maxSpendUsd?: number }) {
  return new MemoryAcceptanceBudgetStore({
    maxProviderRequests: limits?.maxProviderRequests ?? 3,
    maxSpendUsd: limits?.maxSpendUsd ?? 5,
  });
}

describe("acceptance budget config", () => {
  it("is disabled by default", () => {
    expect(parseAcceptanceBudgetConfig({}).enabled).toBe(false);
  });

  it("parses allowlist and caps", () => {
    const cfg = parseAcceptanceBudgetConfig({
      AI_ACCEPTANCE_MODE: "true",
      AI_ACCEPTANCE_DIAGNOSTIC_IDS: `${DIAG}, 11111111-1111-4111-8111-111111111111`,
      AI_ACCEPTANCE_MAX_PROVIDER_REQUESTS: "3",
      AI_ACCEPTANCE_MAX_SPEND_USD: "5",
    });
    expect(cfg.enabled).toBe(true);
    expect(cfg.allowedDiagnosticIds).toEqual([DIAG, "11111111-1111-4111-8111-111111111111"]);
    expect(cfg.maxProviderRequests).toBe(3);
    expect(cfg.maxSpendUsd).toBe(5);
  });

  it("prices only gpt-4o-mini", () => {
    expect(priceForAcceptanceModel("gpt-4o-mini")).toEqual({ input: 0.15, output: 0.6 });
    expect(priceForAcceptanceModel("gpt-4o-mini-2024-07-18")).toEqual({
      input: 0.15,
      output: 0.6,
    });
    expect(priceForAcceptanceModel("gpt-4o")).toBeNull();
    expect(estimateCostMicroUsd("gpt-4o", 100, 100)).toBeNull();
  });
});

describe("acceptance preflight", () => {
  it("rejects non-allowlisted models (no expensive substitution)", () => {
    const result = validateAcceptancePreflight({
      config: acceptanceConfig(),
      model: "gpt-4o",
      diagnosticRunId: DIAG,
      estimatedInputTokens: 100,
    });
    expect(result).toMatchObject({ ok: false, code: "AI_ACCEPTANCE_MODEL_DENIED" });
  });

  it("rejects oversized prompts", () => {
    const result = validateAcceptancePreflight({
      config: acceptanceConfig({ maxInputTokens: 50 }),
      model: "gpt-4o-mini",
      diagnosticRunId: DIAG,
      estimatedInputTokens: 51,
    });
    expect(result).toMatchObject({ ok: false, code: "AI_ACCEPTANCE_INPUT_TOO_LARGE" });
  });

  it("rejects diagnostics outside the synthetic allowlist", () => {
    const result = validateAcceptancePreflight({
      config: acceptanceConfig(),
      model: "gpt-4o-mini",
      diagnosticRunId: "00000000-0000-4000-8000-000000000099",
      estimatedInputTokens: 10,
    });
    expect(result).toMatchObject({ ok: false, code: "AI_ACCEPTANCE_DIAGNOSTIC_DENIED" });
  });
});

describe("interpretWithAcceptanceGuard (mocked provider)", () => {
  it("rejects the 4th provider request", async () => {
    const ledger = store({ maxProviderRequests: 3 });
    const provider = new MockAiProvider({
      model: "gpt-4o-mini",
      usage: { inputTokens: 100, outputTokens: 50 },
    });
    const cfg = acceptanceConfig();

    for (let i = 0; i < 3; i++) {
      await interpretWithAcceptanceGuard({
        config: cfg,
        store: ledger,
        provider,
        context: context(),
        organizationId: ORG,
        diagnosticRunId: DIAG,
        aiInterpretationRunId: AI_RUN,
        configuredModel: "gpt-4o-mini",
      });
    }
    expect(await ledger.countConsumedRequests()).toBe(3);

    await expect(
      interpretWithAcceptanceGuard({
        config: cfg,
        store: ledger,
        provider,
        context: context(),
        organizationId: ORG,
        diagnosticRunId: DIAG,
        aiInterpretationRunId: AI_RUN,
        configuredModel: "gpt-4o-mini",
      }),
    ).rejects.toMatchObject({
      code: "CONFIG",
      message: expect.stringContaining("request cap"),
    });
    expect(await ledger.countConsumedRequests()).toBe(3);
  });

  it("cannot exceed the request cap under concurrency", async () => {
    const ledger = store({ maxProviderRequests: 3 });
    const provider = new MockAiProvider({
      model: "gpt-4o-mini",
      usage: { inputTokens: 80, outputTokens: 40 },
    });
    const cfg = acceptanceConfig();

    const results = await Promise.allSettled(
      Array.from({ length: 8 }, () =>
        interpretWithAcceptanceGuard({
          config: cfg,
          store: ledger,
          provider,
          context: context(),
          organizationId: ORG,
          diagnosticRunId: DIAG,
          aiInterpretationRunId: AI_RUN,
          configuredModel: "gpt-4o-mini",
        }),
      ),
    );

    const fulfilled = results.filter((r) => r.status === "fulfilled");
    const rejected = results.filter((r) => r.status === "rejected");
    expect(fulfilled).toHaveLength(3);
    expect(rejected).toHaveLength(5);
    expect(await ledger.countConsumedRequests()).toBe(3);
  });

  it("counts retries / failed attempts against the allowance", async () => {
    const ledger = store({ maxProviderRequests: 3 });
    const failing = new MockAiProvider({
      model: "gpt-4o-mini",
      error: new AiProviderError("TIMEOUT", "provider timed out"),
    });
    const cfg = acceptanceConfig();

    for (let i = 0; i < 3; i++) {
      await expect(
        interpretWithAcceptanceGuard({
          config: cfg,
          store: ledger,
          provider: failing,
          context: context(),
          organizationId: ORG,
          diagnosticRunId: DIAG,
          aiInterpretationRunId: AI_RUN,
          configuredModel: "gpt-4o-mini",
        }),
      ).rejects.toMatchObject({ code: "TIMEOUT" });
    }

    expect(await ledger.countConsumedRequests()).toBe(3);
    const snapshot = ledger.snapshot();
    expect(snapshot.every((row) => row.errorCode === "TIMEOUT")).toBe(true);

    const okProvider = new MockAiProvider({
      model: "gpt-4o-mini",
      usage: { inputTokens: 10, outputTokens: 5 },
    });
    await expect(
      interpretWithAcceptanceGuard({
        config: cfg,
        store: ledger,
        provider: okProvider,
        context: context(),
        organizationId: ORG,
        diagnosticRunId: DIAG,
        aiInterpretationRunId: AI_RUN,
        configuredModel: "gpt-4o-mini",
      }),
    ).rejects.toMatchObject({ message: expect.stringContaining("request cap") });
  });

  it("rejects oversized prompts before reservation", async () => {
    const ledger = store();
    const provider = new MockAiProvider({ model: "gpt-4o-mini" });
    const estimated = estimateInputTokensForContext(context());

    await expect(
      interpretWithAcceptanceGuard({
        config: acceptanceConfig({ maxInputTokens: Math.max(1, estimated - 1) }),
        store: ledger,
        provider,
        context: context(),
        organizationId: ORG,
        diagnosticRunId: DIAG,
        aiInterpretationRunId: AI_RUN,
        configuredModel: "gpt-4o-mini",
      }),
    ).rejects.toMatchObject({
      code: "CONFIG",
      message: expect.stringContaining("exceed cap"),
    });
    expect(await ledger.countConsumedRequests()).toBe(0);
  });

  it("denies model substitution / expensive model fallback", async () => {
    const ledger = store();
    const provider = new MockAiProvider({
      model: "gpt-4o",
      usage: { inputTokens: 100, outputTokens: 50 },
    });

    await expect(
      interpretWithAcceptanceGuard({
        config: acceptanceConfig(),
        store: ledger,
        provider,
        context: context(),
        organizationId: ORG,
        diagnosticRunId: DIAG,
        aiInterpretationRunId: AI_RUN,
        configuredModel: "gpt-4o-mini",
      }),
    ).rejects.toMatchObject({
      code: "CONFIG",
      message: expect.stringContaining("outside the AI acceptance allowlist"),
    });

    const audits = ledger.snapshot();
    expect(audits).toHaveLength(1);
    expect(audits[0]?.errorCode).toBe("AI_ACCEPTANCE_MODEL_SUBSTITUTION");
    expect(await ledger.countConsumedRequests()).toBe(1);
  });

  it("fails closed when usage is missing", async () => {
    const ledger = store();
    const provider = new MockAiProvider({
      model: "gpt-4o-mini",
      usage: null,
    });

    await expect(
      interpretWithAcceptanceGuard({
        config: acceptanceConfig(),
        store: ledger,
        provider,
        context: context(),
        organizationId: ORG,
        diagnosticRunId: DIAG,
        aiInterpretationRunId: AI_RUN,
        configuredModel: "gpt-4o-mini",
      }),
    ).rejects.toMatchObject({
      code: "INVALID_RESPONSE",
      message: expect.stringContaining("usage was missing"),
    });
    expect(ledger.snapshot()[0]?.errorCode).toBe("AI_ACCEPTANCE_USAGE_UNKNOWN");
  });

  it("fails closed when pricing cannot be determined for the configured model", async () => {
    const ledger = store();
    const provider = new MockAiProvider({ model: "gpt-4o-mini" });

    await expect(
      interpretWithAcceptanceGuard({
        config: acceptanceConfig(),
        store: ledger,
        provider,
        context: context(),
        organizationId: ORG,
        diagnosticRunId: DIAG,
        aiInterpretationRunId: AI_RUN,
        configuredModel: "unknown-model-x",
      }),
    ).rejects.toMatchObject({
      code: "CONFIG",
      message: expect.stringContaining("not allowlisted"),
    });
    expect(await ledger.countConsumedRequests()).toBe(0);
  });

  it("records provider timeout in the ledger and audit metadata", async () => {
    const ledger = store();
    const provider = new MockAiProvider({
      model: "gpt-4o-mini",
      error: new AiProviderError("TIMEOUT", "upstream timed out"),
    });

    let caught: unknown;
    try {
      await interpretWithAcceptanceGuard({
        config: acceptanceConfig(),
        store: ledger,
        provider,
        context: context(),
        organizationId: ORG,
        diagnosticRunId: DIAG,
        aiInterpretationRunId: AI_RUN,
        configuredModel: "gpt-4o-mini",
      });
    } catch (error) {
      caught = error;
    }

    expect(caught).toMatchObject({ code: "TIMEOUT" });
    expect(caught).toMatchObject({
      acceptanceAudits: [
        { action: "ai.acceptance_provider_call_reserved" },
        { action: "ai.acceptance_provider_call_failed", metadata: { code: "TIMEOUT" } },
      ],
    });
    expect(ledger.snapshot()[0]).toMatchObject({
      status: "SETTLED",
      errorCode: "TIMEOUT",
    });
    expect(await ledger.countConsumedRequests()).toBe(1);
  });

  it("emits reserve + settle audits without secrets on success", async () => {
    const ledger = store();
    const provider = new MockAiProvider({
      model: "gpt-4o-mini",
      usage: { inputTokens: 120, outputTokens: 40 },
    });

    const { audits, result } = await interpretWithAcceptanceGuard({
      config: acceptanceConfig(),
      store: ledger,
      provider,
      context: context(),
      organizationId: ORG,
      diagnosticRunId: DIAG,
      aiInterpretationRunId: AI_RUN,
      configuredModel: "gpt-4o-mini",
    });

    expect(result.model).toBe("gpt-4o-mini");
    expect(audits.map((a) => a.action)).toEqual([
      "ai.acceptance_provider_call_reserved",
      "ai.acceptance_provider_call_settled",
    ]);
    const blob = JSON.stringify(audits);
    expect(blob).not.toMatch(/sk-|api[_-]?key|Bearer\s/i);
    expect(await ledger.sumOutstandingMicroUsd()).toBe(
      estimateCostMicroUsd("gpt-4o-mini", 120, 40) ?? 0,
    );
    expect(usdToMicro(5)).toBe(5_000_000);
  });

  it("rejects spend that would exceed the USD 5 cap", async () => {
    const ledger = store({ maxProviderRequests: 3, maxSpendUsd: 0.000001 });
    const provider = new MockAiProvider({
      model: "gpt-4o-mini",
      usage: { inputTokens: 100, outputTokens: 50 },
    });

    await expect(
      interpretWithAcceptanceGuard({
        config: acceptanceConfig({ maxSpendUsd: 0.000001 }),
        store: ledger,
        provider,
        context: context(),
        organizationId: ORG,
        diagnosticRunId: DIAG,
        aiInterpretationRunId: AI_RUN,
        configuredModel: "gpt-4o-mini",
      }),
    ).rejects.toMatchObject({
      message: expect.stringContaining("spend cap"),
    });
  });
});
