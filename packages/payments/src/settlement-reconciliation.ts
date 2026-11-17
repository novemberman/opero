/**
 * Korapay financial reconciliation helpers (M15).
 *
 * Distinguishes three layers that must never be collapsed:
 * 1. Successful customer charge (collection)
 * 2. Merchant settlement batch (provider → merchant balance / batch)
 * 3. Merchant bank payout (balance → bank)
 *
 * Wallet `available_balance` alone is NEVER proof of settlement for a charge.
 */

export type MoneyMinor = {
  amountMinor: number;
  currency: string;
};

export type ChargeRecord = {
  reference: string;
  status: "success" | "failed" | "pending" | "unknown";
  gross: MoneyMinor;
  feeMinor: number | null;
  providerSessionId?: string | null;
  settledAt?: string | null;
  settlementBatchId?: string | null;
};

export type PaymentLedgerRow = {
  reference: string;
  paymentId: string;
  organizationId: string;
  status: "SUCCEEDED" | "PENDING" | "FAILED" | "REFUNDED" | string;
  amountMinor: number;
  currency: string;
  feeMinor: number | null;
  purchaseId: string | null;
  purchaseStatus: string | null;
  entitlementGranted: boolean;
};

export type SettlementBatchHint = {
  batchId: string;
  status: string;
  currency: string;
  amountMinor: number | null;
  references?: string[];
};

export type PayoutHint = {
  payoutId: string;
  status: string;
  currency: string;
  amountMinor: number | null;
  bankReference?: string | null;
  valueDate?: string | null;
};

export type ReconciliationException = {
  code:
    | "AMOUNT_MISMATCH"
    | "FEE_MISMATCH"
    | "MISSING_PURCHASE"
    | "MISSING_ENTITLEMENT"
    | "DUPLICATE_PAYMENT"
    | "SETTLEMENT_UNVERIFIED"
    | "SETTLEMENT_DELAYED"
    | "SETTLEMENT_DISPUTED"
    | "SETTLEMENT_UNSUPPORTED"
    | "PAYOUT_UNVERIFIED"
    | "PAYOUT_UNSUPPORTED"
    | "WALLET_NOT_ATTRIBUTABLE"
    | "REFUND_ENTITLEMENT_OPEN";
  severity: "P0" | "P1" | "P2";
  message: string;
  reference?: string;
};

/**
 * In-memory / report-only settlement evidence (NOT a Prisma model).
 * Persisting Settlement/Payout tables is unjustified until provider list APIs are authorized
 * and attributable; use these records in read-only reconciliation reports only.
 */
export type SettlementEvidenceRecord = {
  provider: "korapay";
  batchId: string;
  status: "settled" | "pending" | "delayed" | "disputed" | "failed" | "unknown";
  currency: string;
  amountMinor: number | null;
  references: string[];
  settledAt?: string | null;
  source: "provider_api" | "owner_dashboard" | "unsupported";
};

export type PayoutEvidenceRecord = {
  provider: "korapay";
  payoutId: string;
  status: "success" | "pending" | "failed" | "unknown";
  currency: string;
  amountMinor: number | null;
  bankReference?: string | null;
  valueDate?: string | null;
  source: "provider_api" | "owner_dashboard" | "unsupported";
};

export type ProviderCapabilityResult<T> =
  | { ok: true; data: T }
  | {
      ok: false;
      state: "UNSUPPORTED" | "UNAUTHORIZED" | "UNAVAILABLE" | "EMPTY";
      detail: string;
    };

export type ChargeReconciliationResult = {
  reference: string;
  layers: {
    collection: "PASS" | "FAIL" | "UNVERIFIED";
    settlementBatch: "PASS" | "FAIL" | "UNVERIFIED";
    bankPayout: "PASS" | "FAIL" | "UNVERIFIED";
  };
  expectedNetMinor: number | null;
  exceptions: ReconciliationException[];
  notes: string[];
};

export function computeExpectedNetMinor(grossMinor: number, feeMinor: number | null): number | null {
  if (feeMinor == null || !Number.isFinite(feeMinor) || feeMinor < 0) return null;
  if (!Number.isFinite(grossMinor) || grossMinor < 0) return null;
  return grossMinor - feeMinor;
}

/** Match provider charge to Opero payment + purchase + entitlement. */
export function matchChargeToLedger(input: {
  charge: ChargeRecord;
  ledger: PaymentLedgerRow;
  duplicateReferences?: string[];
}): { ok: boolean; exceptions: ReconciliationException[] } {
  const exceptions: ReconciliationException[] = [];
  const { charge, ledger } = input;

  if (charge.reference !== ledger.reference) {
    exceptions.push({
      code: "AMOUNT_MISMATCH",
      severity: "P0",
      message: "Charge reference does not match ledger row",
      reference: charge.reference,
    });
  }

  if (charge.status === "success" && ledger.status !== "SUCCEEDED") {
    exceptions.push({
      code: "MISSING_PURCHASE",
      severity: "P0",
      message: `Provider success but payment status=${ledger.status}`,
      reference: charge.reference,
    });
  }

  if (charge.gross.amountMinor !== ledger.amountMinor || charge.gross.currency !== ledger.currency) {
    exceptions.push({
      code: "AMOUNT_MISMATCH",
      severity: "P0",
      message: `Gross mismatch charge=${charge.gross.amountMinor} ledger=${ledger.amountMinor}`,
      reference: charge.reference,
    });
  }

  if (
    charge.feeMinor != null &&
    ledger.feeMinor != null &&
    charge.feeMinor !== ledger.feeMinor
  ) {
    exceptions.push({
      code: "FEE_MISMATCH",
      severity: "P1",
      message: `Fee mismatch charge=${charge.feeMinor} ledger=${ledger.feeMinor}`,
      reference: charge.reference,
    });
  }

  if (charge.status === "success" && !ledger.purchaseId) {
    exceptions.push({
      code: "MISSING_PURCHASE",
      severity: "P0",
      message: "Succeeded payment has no purchase row",
      reference: charge.reference,
    });
  }

  if (
    charge.status === "success" &&
    ledger.purchaseId &&
    ledger.purchaseStatus !== "FULFILLED"
  ) {
    exceptions.push({
      code: "MISSING_PURCHASE",
      severity: "P0",
      message: `Purchase status=${ledger.purchaseStatus ?? "null"} (expected FULFILLED)`,
      reference: charge.reference,
    });
  }

  if (charge.status === "success" && !ledger.entitlementGranted) {
    exceptions.push({
      code: "MISSING_ENTITLEMENT",
      severity: "P0",
      message: "Succeeded payment missing entitlement grant",
      reference: charge.reference,
    });
  }

  const dupes = (input.duplicateReferences ?? []).filter((r) => r === charge.reference);
  if (dupes.length > 1) {
    exceptions.push({
      code: "DUPLICATE_PAYMENT",
      severity: "P0",
      message: `Duplicate payment references detected (${dupes.length})`,
      reference: charge.reference,
    });
  }

  return { ok: exceptions.length === 0, exceptions };
}

/**
 * Evaluate settlement / payout layers. Missing provider APIs → UNVERIFIED, never PASS.
 * Wallet balance alone never upgrades settlement or payout to PASS.
 */
export function evaluateSettlementLayers(input: {
  charge: ChargeRecord;
  settlementBatch?: SettlementBatchHint | null;
  payout?: PayoutHint | null;
  walletAvailableMinor?: number | null;
  settlementEvidence?: SettlementEvidenceRecord | null;
  payoutEvidence?: PayoutEvidenceRecord | null;
  /** When provider settlement listing is explicitly unsupported/unauthorized. */
  settlementUnsupportedDetail?: string | null;
  /** When provider payout listing is explicitly unsupported/unauthorized. */
  payoutUnsupportedDetail?: string | null;
}): ChargeReconciliationResult {
  const exceptions: ReconciliationException[] = [];
  const notes: string[] = [];
  const expectedNetMinor = computeExpectedNetMinor(
    input.charge.gross.amountMinor,
    input.charge.feeMinor,
  );

  const collection: ChargeReconciliationResult["layers"]["collection"] =
    input.charge.status === "success" ? "PASS" : input.charge.status === "pending" ? "UNVERIFIED" : "FAIL";

  if (input.settlementUnsupportedDetail) {
    exceptions.push({
      code: "SETTLEMENT_UNSUPPORTED",
      severity: "P1",
      message: input.settlementUnsupportedDetail,
      reference: input.charge.reference,
    });
  }
  if (input.payoutUnsupportedDetail) {
    exceptions.push({
      code: "PAYOUT_UNSUPPORTED",
      severity: "P1",
      message: input.payoutUnsupportedDetail,
      reference: input.charge.reference,
    });
  }

  const evidence = input.settlementEvidence;
  if (evidence?.status === "delayed") {
    exceptions.push({
      code: "SETTLEMENT_DELAYED",
      severity: "P1",
      message: `Settlement batch ${evidence.batchId} delayed`,
      reference: input.charge.reference,
    });
  }
  if (evidence?.status === "disputed") {
    exceptions.push({
      code: "SETTLEMENT_DISPUTED",
      severity: "P0",
      message: `Settlement batch ${evidence.batchId} disputed`,
      reference: input.charge.reference,
    });
  }

  let settlementBatch: ChargeReconciliationResult["layers"]["settlementBatch"] = "UNVERIFIED";
  if (evidence?.status === "disputed" || evidence?.status === "failed") {
    settlementBatch = "FAIL";
  } else if (input.charge.settlementBatchId || input.settlementBatch?.batchId || evidence?.batchId) {
    const batchId =
      input.charge.settlementBatchId ?? input.settlementBatch?.batchId ?? evidence!.batchId;
    const refs = input.settlementBatch?.references ?? evidence?.references ?? [];
    if (evidence?.status === "delayed") {
      settlementBatch = "UNVERIFIED";
    } else if (refs.length === 0 || refs.includes(input.charge.reference)) {
      settlementBatch = "PASS";
      notes.push(`Settlement batch linked: ${batchId}`);
    } else {
      settlementBatch = "FAIL";
      exceptions.push({
        code: "SETTLEMENT_UNVERIFIED",
        severity: "P1",
        message: `Settlement batch ${batchId} does not list charge reference`,
        reference: input.charge.reference,
      });
    }
  } else {
    exceptions.push({
      code: "SETTLEMENT_UNVERIFIED",
      severity: "P1",
      message: "No settlement batch id or batch listing attributable to this charge",
      reference: input.charge.reference,
    });
  }

  let bankPayout: ChargeReconciliationResult["layers"]["bankPayout"] = "UNVERIFIED";
  const payout = input.payout ?? (input.payoutEvidence
    ? {
        payoutId: input.payoutEvidence.payoutId,
        status: input.payoutEvidence.status,
        currency: input.payoutEvidence.currency,
        amountMinor: input.payoutEvidence.amountMinor,
        bankReference: input.payoutEvidence.bankReference,
        valueDate: input.payoutEvidence.valueDate,
      }
    : null);
  if (payout?.payoutId && payout.status.toLowerCase() === "success") {
    if (
      expectedNetMinor != null &&
      payout.amountMinor != null &&
      payout.amountMinor !== expectedNetMinor
    ) {
      bankPayout = "FAIL";
      exceptions.push({
        code: "PAYOUT_UNVERIFIED",
        severity: "P1",
        message: `Payout amount ${payout.amountMinor} != expected net ${expectedNetMinor}`,
        reference: input.charge.reference,
      });
    } else {
      bankPayout = "PASS";
      notes.push(`Bank payout ${payout.payoutId} status=${payout.status}`);
    }
  } else {
    exceptions.push({
      code: "PAYOUT_UNVERIFIED",
      severity: "P1",
      message: "No successful bank payout attributable to this charge",
      reference: input.charge.reference,
    });
  }

  if (input.walletAvailableMinor != null) {
    notes.push(
      `Wallet available_balance minor=${input.walletAvailableMinor} is aggregate and NOT attributable to ${input.charge.reference}`,
    );
    exceptions.push({
      code: "WALLET_NOT_ATTRIBUTABLE",
      severity: "P2",
      message: "Do not treat wallet balance as settlement proof for this charge",
      reference: input.charge.reference,
    });
  }

  return {
    reference: input.charge.reference,
    layers: { collection, settlementBatch, bankPayout },
    expectedNetMinor,
    exceptions,
    notes,
  };
}

export type DailyReconciliationReport = {
  reportDate: string;
  generatedAt: string;
  chargesReviewed: number;
  exceptions: ReconciliationException[];
  layerSummary: {
    collectionPass: number;
    settlementVerified: number;
    payoutVerified: number;
    unverified: number;
  };
};

export function buildDailyReconciliationReport(input: {
  reportDate: string;
  results: ChargeReconciliationResult[];
  now?: Date;
}): DailyReconciliationReport {
  const exceptions = input.results.flatMap((r) => r.exceptions);
  let collectionPass = 0;
  let settlementVerified = 0;
  let payoutVerified = 0;
  let unverified = 0;
  for (const r of input.results) {
    if (r.layers.collection === "PASS") collectionPass += 1;
    if (r.layers.settlementBatch === "PASS") settlementVerified += 1;
    if (r.layers.bankPayout === "PASS") payoutVerified += 1;
    if (
      r.layers.settlementBatch === "UNVERIFIED" ||
      r.layers.bankPayout === "UNVERIFIED"
    ) {
      unverified += 1;
    }
  }
  return {
    reportDate: input.reportDate,
    generatedAt: (input.now ?? new Date()).toISOString(),
    chargesReviewed: input.results.length,
    exceptions,
    layerSummary: {
      collectionPass,
      settlementVerified,
      payoutVerified,
      unverified,
    },
  };
}

/** Refund / chargeback entitlement rule summary for audits (no side effects). */
export function refundEntitlementRule(input: {
  paymentStatus: string;
  entitlementActive: boolean;
  event: "refund.success" | "chargeback";
}): { revokeRequired: boolean; reason: string } {
  if (input.event === "refund.success" || input.event === "chargeback") {
    if (input.entitlementActive) {
      return {
        revokeRequired: true,
        reason: `${input.event} requires entitlement revocation when grant is still active`,
      };
    }
    return {
      revokeRequired: false,
      reason: `${input.event} noted; entitlement already inactive`,
    };
  }
  return { revokeRequired: false, reason: "no-op" };
}
