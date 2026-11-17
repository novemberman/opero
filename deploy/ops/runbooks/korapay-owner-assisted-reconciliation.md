# Owner-assisted Korapay dashboard reconciliation (M15)

Use when settlement list APIs are inaccessible (M14-A: `GET /settlements` → 401).

## Never claim

- Wallet `available_balance` as proof a specific charge settled or paid out.
- Collection success alone as bank payout proof.

## Layers to verify separately

1. **Collection** — charge success + Opero payment/purchase/entitlement (M14-A PASS for `opero_6c6ee737…`).
2. **Settlement batch** — Dashboard → Settlements: batch ID, schedule, inclusion of reference, net ≈ ₦98.39.
3. **Bank payout** — bank credit amount, value date, bank reference.

## Procedure

1. Open Korapay Live dashboard Settlements for reference `opero_6c6ee737de014c8a9e57fdf63275604b` (and subsequent pilot charges).
2. Record batch ID / status / scheduled date.
3. Confirm destination (Korapay balance vs linked bank).
4. If bank: capture statement line matching expected net (gross − fee) and any extra payout fee.
5. File results into daily reconciliation report; mark UNVERIFIED until each layer evidenced.
6. Do not initiate payouts, refunds, or transfers from Opero tooling.

## Manual dashboard evidence checklist (M14-A reference)

Reference: `opero_6c6ee737de014c8a9e57fdf63275604b`  
Expected net: **₦98.39** (gross ₦100.00 − fee ₦1.61)

| # | Layer | Capture | Status |
|---|-------|---------|--------|
| 1 | Collection | Charge success + Opero payment/purchase/entitlement IDs | PASS (M14-A) — do not re-charge |
| 2 | Settlement batch | Batch ID, schedule/date, reference listed, net ≈ ₦98.39 | **UNVERIFIED** — owner |
| 3 | Bank payout | Bank credit amount, value date, bank reference | **UNVERIFIED** — owner |
| 4 | Negative controls | Confirm wallet balance was **not** used as proof | Required |
| 5 | Disputes | Note any chargeback/dispute flags on the charge | Required |

## Local helpers

- `packages/payments/src/settlement-reconciliation.ts` — `evaluateSettlementLayers`, `buildDailyReconciliationReport`, `matchChargeToLedger`
- `packages/payments/src/settlement-provider-adapter.ts` — explicit `UNSUPPORTED` / `UNAUTHORIZED` / `EMPTY` states (no fabricated settlement)
