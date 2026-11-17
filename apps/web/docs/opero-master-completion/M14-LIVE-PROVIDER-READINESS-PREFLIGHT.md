# M14 — LIVE PROVIDER READINESS PREFLIGHT

**Date:** 2026-11-17  
**Authorization:** Read-only production inspection + local/config audit only  
**Overall verdict:** **PARTIAL PASS / BLOCKED for live execution**

No live Korapay charges, no OpenAI calls, no deploys, no env mutations performed.

**STOP FOR OWNER REVIEW.**

---

## Production baseline (verified)

| Item | Value |
|------|--------|
| API / web tip | `e3c676bd07677b51639557635002420db212e052` (SUCCESS) |
| Worker tip | `09037c7a48279bf1350ced6dd3dec91a552a3cb7` (SUCCESS, unchanged) |
| Migrations finished | **15** |
| Health / ready | API ok + ready (db/redis/storage); web ok |
| Sandbox Gate C | **PASS** (M13-B) |
| Prod `/billing/return` | **PASS** (M13-B3) |
| Commercial launch | **NO-GO** |

---

## M14-A — Korapay live payment preflight

### 1. Merchant account readiness

| Question | Result |
|----------|--------|
| Live credentials configured | **YES** — production API has `KORAPAY_SECRET_KEY` `sk_live_…` and `KORAPAY_PUBLIC_KEY` `pk_live_…` (lengths 48; values not recorded) |
| `PAYMENT_PROVIDER` | `korapay` |
| Merchant activated / KYC complete | **UNVERIFIED** — not observable via Railway/API; owner must confirm in Korapay Live dashboard |
| Live collection enabled | **UNVERIFIED** (dashboard) |
| Settlement bank details | **UNVERIFIED** (dashboard Settlements settings) |
| Dashboard Notification URL | **UNVERIFIED** — owner must attest Live URL equals production webhook below |
| Provider restrictions | **UNVERIFIED** |

**Rule honored:** live API key presence ≠ merchant activation proof.

**Owner actions required before M14-A execute:**  
1) Confirm Live merchant KYC/activation.  
2) Confirm settlement destination bank.  
3) Attest Live Notification URL = production webhook.  
4) Confirm fee schedule for ₦100 card vs bank-transfer on this merchant.

### 2. Live transaction design

| Item | Finding |
|------|---------|
| Provider minimum (published) | **₦100** card and bank-transfer (Korapay support docs) |
| Catalog X-Ray Pro | **₦15,000** (`XRAY_PRO.NGN` = `1_500_000` minor) — **not** proposed for first live test |
| Built-in live probe amount | **₦100** (`LIVE_PILOT_AMOUNT_MINOR` = `10_000`; product `XRAY_PRO_LIVE_PROBE` **active** in prod DB) |
| Expected fees | **UNVERIFIED merchant-specific.** Public indicative: local card ~1.5% (often capped ₦2,000) → ~₦1.50 on ₦100; bank-transfer fee “contact support”. **Do not treat as quote.** |
| Settlement timing (published) | Bank transfer **instant** (to Kora balance/destination rules); card **T+1** |
| Refundability | Korapay published **minimum refund ₦100** → ₦100 probe is at refund floor. Opero has **inbound** `refund.success` revoke; **outbound Refund API not implemented** — refund via Korapay dashboard |
| Reference format | `opero_` + 32 hex (`opero_${uuid without dashes}`) |
| Reconciliation | `payments` / `checkout_intents` / `payment_events` / audits; Korapay Pay-ins + Settlements tabs |

**Proposed exact live amount:** **₦100.00 NGN** (`XRAY_PRO_LIVE_PROBE`), **not** ₦15,000 X-Ray Pro.

### 3. Webhook and callback readiness

| Control | Status |
|---------|--------|
| Production webhook URL | `https://opero-prd-api-production.up.railway.app/api/v1/billing/webhooks/korapay` |
| `BILLING_WEBHOOK_BASE_URL` | `https://opero-prd-api-production.up.railway.app/api/v1` → charge `notification_url` derived |
| HMAC signature | **PASS** (code) — `x-korapay-signature` over `JSON.stringify(data)` with secret key |
| Live signing credential | Live `sk_live_` configured on API (same secret used for verify + webhook HMAC) |
| Idempotency | **PASS** — unique `providerEventKey`; duplicate → no double grant (sandbox + IT proven) |
| Amount/currency match | **PASS** — fulfill only after provider verify |
| Org binding | Payment rows org-scoped; return-context membership-scoped |
| Return URL | Default `${APP_ORIGIN}/billing/return` · `APP_ORIGIN` = prod web |
| `/billing/return` | **PASS** production HTTP 200 (M13-B3) |
| Verify fallback | `POST …/billing/payments/verify` re-queries Korapay |
| Dashboard webhook attestation | **UNVERIFIED** (owner) |

### 4. Payment safety — one-transaction plan (not executed)

Safer path exists — **does not require opening public catalog checkout**:

1. Owner authorizes exact phrase for **₦100** live probe.  
2. Set timed env (owner/ops, separate change window — **not done in this preflight**):  
   - `LIVE_PILOT_ENABLED=true`  
   - `LIVE_PILOT_ORG_ID` / `LIVE_PILOT_REPORT_ID` / `LIVE_PILOT_EXPIRES_AT`  
   - `LIVE_PILOT_MAX_SUCCESSES=1`  
3. Briefly set `EMERGENCY_DISABLE_CHECKOUT=false` (**required** — kill switch precedes live-pilot).  
4. With `LIVE_PILOT_ENABLED=true`, **public** `XRAY_PRO` / subscription checkouts remain **LOCKED** (`LIVE_PILOT_LOCK`). Only allowlisted `…/checkout/live-pilot` works.  
5. One `POST …/billing/checkout/live-pilot` → hosted pay → webhook/verify → fulfill.  
6. Immediately restore `EMERGENCY_DISABLE_CHECKOUT=true` and `LIVE_PILOT_ENABLED=false`.  
7. Reconcile ledger + optional dashboard refund; confirm revoke on `refund.success`.

| Gate | Status |
|------|--------|
| Can live test run without public checkout? | **YES** (live-pilot lock path) |
| Can it run with checkout emergency still ON? | **NO** — `assertCheckoutEnabled()` blocks; timed emergency-off required |
| Probe price seeded in prod | **YES** · ₦100 active |
| LIVE_PILOT env presently set | **NO** — all `LIVE_PILOT_*` absent (defaults disabled) |

**If owner refuses any emergency-off window:** live charge is **BLOCKED** until a dedicated bypass (not present).

---

## M14-B — Live OpenAI preflight

### 1. Provider configuration

| Item | Result |
|------|--------|
| Abstraction | **PASS** — `AiProviderPort` / `createAiProviderFromEnv` (default **mock**) |
| Production `AI_PROVIDER` | **ABSENT** → mock on API and worker |
| `OPENAI_API_KEY` / `OPENAI_MODEL` | **ABSENT** on API and worker |
| Prompt version | `ai.interpret.v2` |
| Structured JSON schema | Zod parse + grounding checks |
| Timeout default | `AI_TIMEOUT_MS` = 30_000 |
| Retries | `AI_MAX_RETRIES` = 1 → up to 2 attempts (queue) |
| Usage logging | Run metadata stores provider/model/promptVersion; **no** spend governor in-app |
| Fallback | OpenAI path does **not** silently fall back to mock if misconfigured (throws) |

### 2. Data protection

| Control | Status |
|---------|--------|
| Synthetic fixture available | **YES** — pilot doc/report lifecycle proven; diagnostics can use synthetic facts |
| Facts-only prompt | **PASS** — numbers only from diagnostic facts; untrusted_data injection rules |
| No invented BHS / benchmarks | **PASS** (prompt + grounding) |
| Tenant isolation | Org-scoped AI runs |
| Secrets | Keys would be env-only; currently unset |
| Sensitive logging | Avoid logging raw prompts/keys (ops discipline) |

### 3. Planned live interpretation checks (when authorized)

- Structured output validates.  
- Claims grounded; unsupported numbers rejected.  
- `INSUFFICIENT_DATA` / null metrics not invented.  
- Provider/model/promptVersion audited on run.  
- Error path does not publish fabricated narrative.

### 4. Cost controls

| Item | Proposal (not executed) |
|------|-------------------------|
| Intended model | `gpt-4o-mini` (or owner-approved successor) |
| Published pricing (OpenAI standard) | **$0.15 / 1M input** · **$0.60 / 1M output** (as of public docs ~2026-11) |
| Estimated single-run tokens | ~2–8k in + ~1–3k out → **≪ $0.01** typical |
| Proposed expenditure ceiling | **≤ $5 USD** · **≤ 3** live runs · one org |
| In-app budget enforcement | **MISSING** — rely on OpenAI project limits + short window |
| Credentials readiness | **BLOCKED_EXTERNAL** |

---

## M14-C — Operational acceptance

| Area | Verdict |
|------|---------|
| API / web / worker health | **PASS** (ready checks green) |
| DB / Redis / storage (ready) | **PASS** |
| Migrations | **15** unchanged |
| PITR | **PASS** (prior attestation enabled + bucketWired; not re-probed live this preflight) |
| UptimeRobot / alert delivery | **PARTIAL / UNVERIFIED** — monitors historically submitted; owner Activate + inbox **unconfirmed** |
| Railway soft cost alert | ~$150 (A9) — delivery to ops inbox **owner-confirm** |
| Emergency checkout / uploads | **ON** (`true`) |
| Registration | **disabled** |
| Synthetic issuance | **OFF** (`SYNTHETIC_ENTITLEMENT_ENABLED=false`) |
| Active grants / payments | **0 / 0** |
| Queue monitoring | Ops/status (token-gated); no dedicated pager |
| Payment/AI failure alerting | **PARTIAL** — logs + ops; no in-app pager |
| Incident response | Kill switches + payment-ops playbooks; secondary escalation owner-pending |

### Unresolved operational risks

1. Live Korapay keys present while checkout dormant (mitigated by emergency + no LIVE_PILOT env).  
2. Dashboard webhook URL attestation missing.  
3. External uptime/alert delivery unconfirmed.  
4. No in-app AI spend governor.  
5. Outbound refund API absent (dashboard refund + webhook revoke only).  
6. Shared storage bucket residual (D-P2-001).

---

## M14-D — Separate GO / NO-GO

| Decision | Call | Why |
|----------|------|-----|
| 1. Controlled live Korapay test (₦100 probe) | **CONDITIONAL GO** after owner dashboard attestations + timed `LIVE_PILOT_*` + brief checkout-emergency off | Code/path ready; merchant/webhook **UNVERIFIED**; not blocked on public checkout |
| 2. Controlled live OpenAI test | **NO-GO / BLOCKED_EXTERNAL** | No `OPENAI_API_KEY` / model; provider still mock |
| 3. Restricted customer pilot | **CONDITIONAL GO** (docs + mock AI + no pay) after invite policy | Registration stays off |
| 4. Public commercial launch | **NO-GO** | Emergencies ON; live settle + live AI open; alerting partial |

A PASS on sandbox Korapay or redirect repair **does not** approve live money or live AI.

---

## Exact owner authorization requirements (proposed)

| Action | Phrase / requirement |
|--------|----------------------|
| Live ₦100 Korapay probe | `AUTHORIZE OPERO M14-A LIVE PILOT ₦100 KORAPAY` **plus** dashboard webhook + KYC attestations **plus** timed env change auth |
| Timed checkout emergency off | Explicit duration + “live-pilot lock only” scope |
| Live OpenAI acceptance | `AUTHORIZE OPERO M14-B LIVE OPENAI ACCEPTANCE` after keys/budget installed (separate change auth) |
| Open public checkout / registration | Separate commercial authorizations (not M14) |

### Recommended sequence

1. Owner Korapay Live dashboard attestations (webhook, KYC, settlement, fees).  
2. **M14-A** ₦100 live-pilot probe → refund drill.  
3. Install OpenAI credentials + project spend limit → **M14-B** ≤$5 / ≤3 runs on synthetic diagnostics.  
4. **M14-C** consolidate provider acceptance.  
5. Restricted invited pilot (still no public launch).  
6. Public commercial only after separate GO.

---

## Verdict summary

**PARTIAL PASS** as a readiness *program*: production baseline healthy; sandbox + redirect proven; live-pilot **₦100** path designed without public catalog checkout; live AI **blocked** on missing credentials; merchant dashboard state **unverified**.

**Do not execute M14-A or M14-B without the authorizations above.**
