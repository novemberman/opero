import { describe, expect, it, vi } from "vitest";
import {
  createSettlementProviderAdapter,
  KorapaySettlementReadAdapter,
  UnsupportedKorapaySettlementAdapter,
} from "./settlement-provider-adapter.js";
import {
  buildDailyReconciliationReport,
  evaluateSettlementLayers,
  matchChargeToLedger,
} from "./settlement-reconciliation.js";

const REF = "opero_6c6ee737de014c8a9e57fdf63275604b";

describe("settlement-provider-adapter", () => {
  it("default unsupported adapter returns explicit UNSUPPORTED states", async () => {
    const adapter = new UnsupportedKorapaySettlementAdapter();
    const settlements = await adapter.listSettlements();
    const payouts = await adapter.listPayouts();
    const balance = await adapter.getWalletBalance();
    expect(settlements.ok).toBe(false);
    if (!settlements.ok) expect(settlements.state).toBe("UNSUPPORTED");
    expect(payouts.ok).toBe(false);
    if (!payouts.ok) expect(payouts.state).toBe("UNSUPPORTED");
    expect(balance.ok).toBe(false);
    if (!balance.ok) expect(balance.state).toBe("UNSUPPORTED");
  });

  it("maps 401 settlements list to UNAUTHORIZED without fabricating rows", async () => {
    const fetchImpl = vi.fn().mockResolvedValue({
      status: 401,
      ok: false,
      json: async () => ({ message: "Invalid authentication token" }),
    });
    const adapter = new KorapaySettlementReadAdapter({
      secretKey: "sk_test_dummy_key_value",
      fetchImpl: fetchImpl as unknown as typeof fetch,
    });
    const result = await adapter.listSettlements();
    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.state).toBe("UNAUTHORIZED");
    expect(fetchImpl).toHaveBeenCalledOnce();
  });

  it("maps empty payout list to EMPTY and never treats wallet as attributable", async () => {
    const fetchImpl = vi.fn().mockImplementation(async (url: string) => {
      if (String(url).includes("/payouts")) {
        return { status: 200, ok: true, json: async () => ({ data: [] }) };
      }
      if (String(url).includes("/balances")) {
        return {
          status: 200,
          ok: true,
          json: async () => ({ data: { available_balance: 6493.58 } }),
        };
      }
      return { status: 404, ok: false, json: async () => ({}) };
    });
    const adapter = createSettlementProviderAdapter({
      mode: "korapay-read",
      secretKey: "sk_test_dummy_key_value",
      fetchImpl: fetchImpl as unknown as typeof fetch,
    });
    const payouts = await adapter.listPayouts();
    expect(payouts.ok).toBe(false);
    if (!payouts.ok) expect(payouts.state).toBe("EMPTY");

    const balance = await adapter.getWalletBalance({ currency: "NGN" });
    expect(balance.ok).toBe(true);
    if (balance.ok) {
      expect(balance.data.attributable).toBe(false);
      expect(balance.data.availableMinor).toBe(649_358);
    }
  });

  it("covers duplicate, missing, delayed, and disputed settlement scenarios", () => {
    const charge = {
      reference: REF,
      status: "success" as const,
      gross: { amountMinor: 10_000, currency: "NGN" },
      feeMinor: 161,
    };
    const ledgerOk = {
      reference: REF,
      paymentId: "fd1ab28d",
      organizationId: "6693e901",
      status: "SUCCEEDED",
      amountMinor: 10_000,
      currency: "NGN",
      feeMinor: 161,
      purchaseId: "31cfce39",
      purchaseStatus: "FULFILLED",
      entitlementGranted: true,
    };

    const duplicate = matchChargeToLedger({
      charge,
      ledger: ledgerOk,
      duplicateReferences: [REF, REF],
    });
    expect(duplicate.exceptions.some((e) => e.code === "DUPLICATE_PAYMENT")).toBe(true);

    const missing = matchChargeToLedger({
      charge,
      ledger: { ...ledgerOk, purchaseId: null, purchaseStatus: null, entitlementGranted: false },
    });
    expect(missing.exceptions.some((e) => e.code === "MISSING_PURCHASE")).toBe(true);
    expect(missing.exceptions.some((e) => e.code === "MISSING_ENTITLEMENT")).toBe(true);

    const delayed = evaluateSettlementLayers({
      charge,
      settlementEvidence: {
        provider: "korapay",
        batchId: "batch-delay",
        status: "delayed",
        currency: "NGN",
        amountMinor: 9839,
        references: [REF],
        source: "owner_dashboard",
      },
      settlementUnsupportedDetail: null,
    });
    expect(delayed.layers.settlementBatch).toBe("UNVERIFIED");
    expect(delayed.exceptions.some((e) => e.code === "SETTLEMENT_DELAYED")).toBe(true);

    const disputed = evaluateSettlementLayers({
      charge,
      settlementEvidence: {
        provider: "korapay",
        batchId: "batch-dispute",
        status: "disputed",
        currency: "NGN",
        amountMinor: 9839,
        references: [REF],
        source: "owner_dashboard",
      },
    });
    expect(disputed.layers.settlementBatch).toBe("FAIL");
    expect(disputed.exceptions.some((e) => e.code === "SETTLEMENT_DISPUTED")).toBe(true);

    const unsupported = evaluateSettlementLayers({
      charge,
      settlementUnsupportedDetail: "settlements API unsupported",
      payoutUnsupportedDetail: "payouts API unsupported",
      walletAvailableMinor: 649_358,
    });
    expect(unsupported.layers.collection).toBe("PASS");
    expect(unsupported.layers.settlementBatch).toBe("UNVERIFIED");
    expect(unsupported.layers.bankPayout).toBe("UNVERIFIED");
    expect(unsupported.exceptions.some((e) => e.code === "SETTLEMENT_UNSUPPORTED")).toBe(true);
    expect(unsupported.exceptions.some((e) => e.code === "PAYOUT_UNSUPPORTED")).toBe(true);
    expect(unsupported.exceptions.some((e) => e.code === "WALLET_NOT_ATTRIBUTABLE")).toBe(true);

    const report = buildDailyReconciliationReport({
      reportDate: "2026-11-17",
      results: [delayed, disputed, unsupported],
      now: new Date("2026-11-17T23:00:00.000Z"),
    });
    expect(report.chargesReviewed).toBe(3);
    expect(report.layerSummary.collectionPass).toBe(3);
    expect(report.layerSummary.settlementVerified).toBe(0);
    expect(report.layerSummary.payoutVerified).toBe(0);
  });
});
