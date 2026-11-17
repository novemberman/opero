# M15-02 — Korapay Settlement & Financial Reconciliation

**Date:** 2026-11-17  
**Live reference:** `opero_6c6ee737de014c8a9e57fdf63275604b`  
**Status:** **PARTIAL** — collection/fulfilment PASS (M14-A); merchant settlement batch + bank payout **UNVERIFIED**

**STOP FOR OWNER REVIEW.**  
No payments, refunds, payouts, or transfers were initiated.

---

## Three-layer model (mandatory)

| Layer | Meaning | M14-A / M15 status |
|-------|---------|-------------------|
| 1. Successful charge (collection) | Customer paid; provider charge success | **PASS** |
| 2. Merchant settlement batch | Charge included in provider settlement → merchant balance/batch | **UNVERIFIED** |
| 3. Merchant bank payout | Funds leave Korapay to linked bank | **UNVERIFIED** |

**Wallet `available_balance` is never proof of settlement for a charge.**

## Known economics (reference)

| Field | Value |
|-------|-------|
| Gross | NGN 100.00 (10_000 minor) |
| Provider fee | NGN 1.61 (161 minor) |
| Expected net | NGN 98.39 (9_839 minor) |

## Matching chains (verified in M14-A; helpers covered in M15 unit tests)

1. Transaction → Payment (`fd1ab28d-…` SUCCEEDED)  
2. Payment → Purchase (`31cfce39-…` FULFILLED)  
3. Purchase → Entitlement (granted; idempotent re-verify ALREADY_FULFILLED)  
4. Webhook idempotency — single accepted `charge.success` event  
5. Duplicate payment detection — helper flags duplicate references  

## Implemented locally (M15)

| Capability | Location | Test |
|------------|----------|------|
| `matchChargeToLedger` | `packages/payments/src/settlement-reconciliation.ts` | PASS |
| `evaluateSettlementLayers` | same | PASS (UNVERIFIED when APIs absent) |
| `computeExpectedNetMinor` | same | PASS (9839) |
| `buildDailyReconciliationReport` | same | PASS |
| `refundEntitlementRule` | same | PASS |
| Owner-assisted procedure | `deploy/ops/runbooks/korapay-owner-assisted-reconciliation.md` | Doc |

In-app evidence reconciliation (`apps/api/src/reconciliation`) remains **diagnostic evidence conflict** tooling — distinct from Korapay cash settlement.

**Application inventory (confirmed):** charge init/verify/webhook HMAC + payment→purchase→entitlement matching and webhook idempotency are **implemented** in `apps/api` billing + `packages/payments`. There are **no** Prisma `Settlement`/`Payout` models, **no** Korapay `/settlements` `/payouts` `/balances` clients in `packages/payments` (charges only), and **no** scheduled daily finance recon job — M15 helpers + owner dashboard procedure cover that gap until authorized.

## Existing production payment controls (unchanged)

- Webhook signature verification + provider re-verify before fulfil  
- Fulfilment idempotency (`ALREADY_FULFILLED`)  
- Inbound refund/chargeback entitlement revoke paths (no outbound Refund API)  

## Settlement API status (historical M14-A, not re-charged)

| Probe | Result |
|-------|--------|
| Charge retrieve | success; no settlement batch keys on charge |
| Payouts list | empty / none attributable |
| Settlements list | **401** Invalid authentication token |
| Balances | aggregate NGN available_balance observed historically — **not attributable** |

Disposition remains **UNVERIFIED** for layers 2–3. No new live Korapay financial calls were made in M15 beyond read-only platform health.

## Daily reconciliation report (spec)

Generate via `buildDailyReconciliationReport` over day’s charges:

- counts: collection PASS / settlement verified / payout verified / unverified  
- exception codes: AMOUNT_MISMATCH, FEE_MISMATCH, MISSING_PURCHASE, MISSING_ENTITLEMENT, DUPLICATE_PAYMENT, SETTLEMENT_UNVERIFIED, PAYOUT_UNVERIFIED, WALLET_NOT_ATTRIBUTABLE, REFUND_ENTITLEMENT_OPEN  

Owner dashboard procedure required until settlements API access is restored.

## Refund / reversal entitlement rules

| Event | Rule |
|-------|------|
| `refund.success` | Revoke active entitlement |
| chargeback | Revoke active entitlement |
| Opero outbound refund API | **Not implemented** — escalate to owner + Korapay dashboard |

## Owner approvals required

1. Complete owner-assisted settlement/payout attestation for `opero_6c6ee737…`.  
2. Restore or document settlements API credentials/scopes if listing should work.  
3. Authorize any future payout verification probes (read-only).  
4. Do not treat commercial readiness as complete while layers 2–3 UNVERIFIED.

## Verdict

**COLLECTION + ENTITLEMENT RECONCILIATION: PASS**  
**MERCHANT SETTLEMENT + BANK PAYOUT: UNVERIFIED**  
**OVERALL WS2: PARTIAL**
