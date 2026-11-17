import { describe, expect, it } from "vitest";
import {
  buildDailyReconciliationReport,
  computeExpectedNetMinor,
  evaluateSettlementLayers,
  matchChargeToLedger,
  refundEntitlementRule,
} from "./settlement-reconciliation.js";

const REF = "opero_6c6ee737de014c8a9e57fdf63275604b";

describe("settlement-reconciliation", () => {
  it("computes expected net for M14-A reference economics", () => {
    expect(computeExpectedNetMinor(10_000, 161)).toBe(9839);
  });

  it("matches successful charge to fulfilled purchase + entitlement", () => {
    const result = matchChargeToLedger({
      charge: {
        reference: REF,
        status: "success",
        gross: { amountMinor: 10_000, currency: "NGN" },
        feeMinor: 161,
      },
      ledger: {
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
      },
    });
    expect(result.ok).toBe(true);
    expect(result.exceptions).toHaveLength(0);
  });

  it("flags missing entitlement as P0", () => {
    const result = matchChargeToLedger({
      charge: {
        reference: REF,
        status: "success",
        gross: { amountMinor: 10_000, currency: "NGN" },
        feeMinor: 161,
      },
      ledger: {
        reference: REF,
        paymentId: "fd1ab28d",
        organizationId: "6693e901",
        status: "SUCCEEDED",
        amountMinor: 10_000,
        currency: "NGN",
        feeMinor: 161,
        purchaseId: "31cfce39",
        purchaseStatus: "FULFILLED",
        entitlementGranted: false,
      },
    });
    expect(result.ok).toBe(false);
    expect(result.exceptions.some((e) => e.code === "MISSING_ENTITLEMENT")).toBe(true);
  });

  it("marks settlement and payout UNVERIFIED when APIs unavailable (M14-A posture)", () => {
    const evaluated = evaluateSettlementLayers({
      charge: {
        reference: REF,
        status: "success",
        gross: { amountMinor: 10_000, currency: "NGN" },
        feeMinor: 161,
      },
      settlementBatch: null,
      payout: null,
      walletAvailableMinor: 649_358,
    });
    expect(evaluated.layers.collection).toBe("PASS");
    expect(evaluated.layers.settlementBatch).toBe("UNVERIFIED");
    expect(evaluated.layers.bankPayout).toBe("UNVERIFIED");
    expect(evaluated.expectedNetMinor).toBe(9839);
    expect(evaluated.exceptions.some((e) => e.code === "WALLET_NOT_ATTRIBUTABLE")).toBe(true);
  });

  it("PASSes settlement when batch lists the reference", () => {
    const evaluated = evaluateSettlementLayers({
      charge: {
        reference: REF,
        status: "success",
        gross: { amountMinor: 10_000, currency: "NGN" },
        feeMinor: 161,
        settlementBatchId: "batch-1",
      },
      settlementBatch: {
        batchId: "batch-1",
        status: "settled",
        currency: "NGN",
        amountMinor: 9839,
        references: [REF],
      },
      payout: {
        payoutId: "po-1",
        status: "success",
        currency: "NGN",
        amountMinor: 9839,
        bankReference: "BNK-1",
      },
    });
    expect(evaluated.layers.settlementBatch).toBe("PASS");
    expect(evaluated.layers.bankPayout).toBe("PASS");
  });

  it("builds daily report summaries without claiming unverified as pass", () => {
    const unverified = evaluateSettlementLayers({
      charge: {
        reference: REF,
        status: "success",
        gross: { amountMinor: 10_000, currency: "NGN" },
        feeMinor: 161,
      },
    });
    const report = buildDailyReconciliationReport({
      reportDate: "2026-11-17",
      results: [unverified],
      now: new Date("2026-11-17T18:00:00.000Z"),
    });
    expect(report.layerSummary.collectionPass).toBe(1);
    expect(report.layerSummary.settlementVerified).toBe(0);
    expect(report.layerSummary.payoutVerified).toBe(0);
    expect(report.layerSummary.unverified).toBe(1);
  });

  it("requires entitlement revoke on refund when grant is active", () => {
    expect(
      refundEntitlementRule({
        paymentStatus: "REFUNDED",
        entitlementActive: true,
        event: "refund.success",
      }).revokeRequired,
    ).toBe(true);
  });
});
