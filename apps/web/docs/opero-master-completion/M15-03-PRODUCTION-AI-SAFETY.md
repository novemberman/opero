# M15-03 — PRODUCTION AI SAFETY (AUDIT & ROLLOUT CHECKLIST)

**Date:** 2026-11-17  
**Status:** DRAFT — DOCUMENTATION ONLY (production AI **not** enabled)  
**Local workspace SHA:** `27bb347c543f425c102e128075e63d7c77b9ff80` (re-check before any deploy)  
**Related acceptance:** M14-B6B governed live OpenAI on `korapay-rehearsal` release `69e0688353539663d3bc3ee7a0a6ac7dab3f9c37` (campaign 2/3 requests; second ledger ~USD 0.001042). First historical provider charge/tokens remain **UNVERIFIED**.

This document is an **audit + release plan**. It does **not** authorize enabling production AI.

### Hard rules (non-negotiable)

- No production data mutation for this gate.
- Do **not** enable public signup, uploads, checkout, or live AI without separate owner authorization.
- No payments or refunds as part of this checklist.
- No deploy without owner auth.
- No fabricated evidence — mark gaps **UNVERIFIED** / **FAIL** / **BLOCKED**, never invent **PASS**.

**STOP FOR OWNER REVIEW.**

---

## 1. Current production posture (do not claim AI enabled)

| Control | Evidence status | Notes |
|---------|-----------------|-------|
| Production AI vars (`AI_*` / `OPENAI_*`) | **ABSENT / OFF** (per M14-B6 family) | Do **not** claim prod AI enabled |
| Prod API tip (last recorded) | `a3ee7293-…` @ 2026-11-17 15:46:36Z | Image lineage roughly `a3ee7293` / prior rehearsal defective `fe46e221`; **APP_VERSION stamp may drift** — verify digest + `RAILWAY_GIT_COMMIT_SHA`, not stamp alone |
| Governor release on rehearsal | **PASS** — `69e0688…` API+worker | Digests recorded in M14-B6A/B6B |
| Production on governor release ≥`69e0688` | **UNVERIFIED / NOT DONE** | Prerequisite before any prod AI arm |
| `ai_acceptance_provider_calls` migration on prod DB | **UNVERIFIED / NOT DONE** | Local migration `20261117180000_m14b_ai_acceptance_budget` exists |
| Emergencies uploads + checkout | **ON (disabled)** | Keep unless separately authorized |
| `PUBLIC_REGISTRATION_ENABLED` | **false** (prod posture) | Keep off |
| `LIVE_PILOT_ENABLED` | **false** | Keep off unless authorized probe |

---

## 2. Evidence table (code / prior gates)

| Item | Status | Evidence |
|------|--------|----------|
| Acceptance mode default-off | **PASS** (code) | `AI_ACCEPTANCE_MODE` default `false` in `apps/api/src/config/env.ts` |
| OpenAI requires acceptance mode | **PASS** (code) | Boot validation: `AI_PROVIDER=openai` ⇒ `AI_ACCEPTANCE_MODE=true` |
| Model allowlist | **PASS** (code) | Acceptance mode allowlists `gpt-4o-mini` only |
| Request / spend caps | **PASS** (code + M14-B) | Max provider requests ≤3; max spend USD ≤5; token caps |
| Durable budget ledger | **PASS** (code) | Migration `packages/database/prisma/migrations/20261117180000_m14b_ai_acceptance_budget/` |
| Reserve → call → settle | **PASS** (rehearsal M14-B6B) | Run `b55e1fb9-…`; ledger settle **1042** micro-USD |
| Ungoverned AI alert rule | **PASS** (local helpers) | `packages/shared/src/ops-monitoring.ts` rule `ungoverned-ai` (P0) |
| AI budget exhaust alert | **PASS** (local helpers) | Rule `ai-budget-exhaust` (P0) |
| Production AI live call | **NOT PERFORMED** | Intentionally blocked |
| Historical first live charge/tokens | **UNVERIFIED** | Campaign request 1 preserved; ledger incomplete historically |

---

## 3. Feature-flag / kill-switch plan

### 3.1 Safe defaults (always restore to these unless owner says otherwise)

| Variable | Safe value | Role |
|----------|------------|------|
| `AI_PROVIDER` | `mock` | No provider spend |
| `AI_ACCEPTANCE_MODE` | `false` | Governor window closed |
| `OPENAI_API_KEY` | unset / rotated offline | No credential in hot path |
| `OPENAI_MODEL` | unset or `gpt-4o-mini` only if armed | Allowlist |
| `AI_ACCEPTANCE_DIAGNOSTIC_IDS` | unset when off | Synthetic allowlist only when armed |
| `AI_ACCEPTANCE_MAX_PROVIDER_REQUESTS` | ≤3 (prefer 1 for first prod probe) | Hard campaign cap |
| `AI_ACCEPTANCE_MAX_SPEND_USD` | ≤5 (prefer ≪5 for first probe) | Hard spend ceiling |
| `AI_MAX_RETRIES` | `0` for first prod probe | Prevent retry multiplication |
| `EMERGENCY_DISABLE_UPLOADS` | `true` unless owner opens window | Upload kill |
| `EMERGENCY_DISABLE_CHECKOUT` | `true` unless owner opens window | Checkout kill |
| `PUBLIC_REGISTRATION_ENABLED` | `false` | Invitation-only |
| `LIVE_PILOT_ENABLED` | `false` | No live probe checkout |

### 3.2 Kill-switch order (fastest safe shutdown)

1. Set `AI_PROVIDER=mock` and `AI_ACCEPTANCE_MODE=false` on **API + worker** (prefer `--skip-deploys` + in-place redeploy if platform supports it).
2. Confirm availability surfaces `provider=mock`, `acceptanceMode=false`.
3. Confirm no `QUEUED` / `RUNNING` AI jobs; drain or cancel only with owner auth.
4. Optionally unset `OPENAI_API_KEY` after shutdown confirmation.
5. Do **not** flip registration/uploads/checkout as a side effect of AI shutdown.

### 3.3 Conservative first-prod limits (if later authorized)

| Limit | Recommended first window |
|-------|--------------------------|
| Diagnostics allowlist | Exactly **one** synthetic diagnostic UUID |
| Max new provider requests | **1** |
| Max spend USD | **1** (still ≤5 hard cap) |
| Model | `gpt-4o-mini` only |
| Retries | `AI_MAX_RETRIES=0` |
| Customer / production financial docs | **Forbidden** in allowlist |
| Concurrent AI jobs | **0** before arm |

---

## 4. Prerequisites (must all be true before any prod AI arm)

| # | Prerequisite | Status now |
|---|--------------|------------|
| P1 | Owner written authorization naming production AI scope | **REQUIRED — not claimed** |
| P2 | Deploy governor release **≥ `69e0688353539663d3bc3ee7a0a6ac7dab3f9c37`** to **prod API + prod worker** | **NOT DONE** |
| P3 | Post-deploy: image digest + `RAILWAY_GIT_COMMIT_SHA` agree; governor modules present (`governor-runtime`, `acceptance-*`); boot assert healthy | **UNVERIFIED** |
| P4 | Apply `20261117180000_m14b_ai_acceptance_budget` on production Postgres | **UNVERIFIED / NOT DONE** |
| P5 | Dedicated OpenAI project credentials + owner budget attestation | **UNVERIFIED** for prod |
| P6 | Flags remain **OFF by default**; arm only under acceptance mode + allowlist | **PASS** as code default |
| P7 | Health `/api/v1/health` + ready `/api/v1/ready` (db/redis/storage) **200** after deploy | **UNVERIFIED** post future deploy |
| P8 | Ops status queues readable (`GET /api/v1/ops/status` with ops token) | **Code present**; prod probe **UNVERIFIED** this doc |
| P9 | Production emergencies / registration / LIVE_PILOT posture re-verified | **Re-check required** |

---

## 5. Exact release plan (owner-authorized only)

### Phase A — Deploy governor (AI still OFF)

1. Owner authorizes production deploy of release ≥`69e0688…` for **API + worker** only (web not required for provider path).
2. Apply migration `20261117180000_m14b_ai_acceptance_budget` (additive table `ai_acceptance_provider_calls`).
3. Leave `AI_PROVIDER=mock`, `AI_ACCEPTANCE_MODE=false`; do **not** set live OpenAI keys yet (or set keys but keep provider mock).
4. Verify:
   - Deploy SUCCESS
   - Digest / Git SHA match release
   - `/health` + `/ready` **200**
   - In-image governor artifacts present
   - `APP_VERSION` ≡ `RAILWAY_GIT_COMMIT_SHA` (mismatch = **FAIL**; do not arm)
5. Record digests, deploy IDs, migration apply evidence.

### Phase B — Arm (separate authorization string)

1. Owner issues a **new** authorization for a bounded acceptance window (e.g. one request).
2. Arm API + worker with conservative limits (§3.3).
3. Wait healthy/ready; confirm `acceptanceMode=true`, allowlist exact.
4. Execute **only** the authorized synthetic interpretation(s).
5. Capture ledger reserve/settle, audits, grounding metrics.
6. **Immediate** kill-switch to mock + acceptance false (§3.2).

### Phase C — Evidence pack

- Request count vs cap  
- Actual micro-USD  
- Diagnostic ID(s)  
- Shutdown confirmation  
- Explicit statement: production customer data **not** used  

---

## 6. Rollback criteria (automatic / mandatory)

Rollback (kill-switch §3.2) **immediately** if any of:

| Trigger | Action |
|---------|--------|
| `APP_VERSION` ≠ deploy SHA / governor modules missing | Do not arm; redeploy or roll image back |
| Ungoverned provider call detected | Kill AI; page as P0 `ungoverned-ai` |
| Budget refuse / cap approached unexpectedly | Kill AI; page as P0 `ai-budget-exhaust` |
| Spend or tokens exceed attested window | Kill AI; freeze further arms |
| `/ready` fails (db/redis/storage) during window | Kill AI; stabilize infra first |
| Any non-allowlisted diagnostic attempted | Kill AI; audit |
| Owner or ops uncertainty | Kill AI first, investigate second |

Image rollback: redeploy last known-good prod digests (recorded tip `a3ee7293-…` lineage until superseded) **only** with owner auth.

---

## 7. Audit checklist (sign-off grid)

| # | Check | Result |
|---|-------|--------|
| 1 | Prod AI currently disabled | **PASS** (documented posture) |
| 2 | Governor code + migration exist locally | **PASS** |
| 3 | Rehearsal governed live acceptance completed | **PASS** (M14-B6B) |
| 4 | Prod API+worker on ≥`69e0688` | **UNVERIFIED** |
| 5 | Prod migration applied | **UNVERIFIED** |
| 6 | Prod credentials + budget attested | **UNVERIFIED** |
| 7 | Monitoring alert routes externally wired | **UNVERIFIED** (rules exist in `ops-monitoring.ts`; destinations not claimed) |
| 8 | Prod AI enabled for customers | **NO — not claimed** |

---

## 8. Gaps

- Production has **not** received the governor release under this program.
- External alert routing (page/ticket) for P0 AI rules is **UNVERIFIED**.
- Historical first live OpenAI charge remains **UNVERIFIED**.
- APP_VERSION stamp drift risk (D-P2-003) — treat digest+SHA as source of truth.
- Continuous production AI (non-acceptance, customer traffic) is **out of scope** and **BLOCKED**.

---

## 9. Owner approvals required

1. Authorize production **deploy** of governor release ≥`69e0688` (API+worker) + migration — AI remains OFF.  
2. Separately authorize any **production AI arm** (scope, max requests, max USD, diagnostic IDs).  
3. Authorize any rollback that changes production images or secrets.  
4. Do **not** approve public registration, uploads, checkout, or ungoverned `AI_PROVIDER=openai` without acceptance mode.

**STOP FOR OWNER REVIEW.**
