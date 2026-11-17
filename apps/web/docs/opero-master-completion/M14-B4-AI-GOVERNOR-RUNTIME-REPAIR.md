# M14-B4 — AI COST GOVERNOR RUNTIME REPAIR

**Date:** 2026-11-17  
**Mode:** Local investigation, engineering, compiled-image verification, mocked tests only  
**Overall verdict:** **PASS** (local RC + compiled image) · **BLOCKED** (rehearsal redeploy pending owner approval)

No live OpenAI requests, production changes, provider spending, environment mutations, migrations, payments, checkout/upload/registration activation, or infrastructure purchases were performed.

**STOP FOR OWNER REVIEW.**

---

## Root cause

| Fact | Value |
|------|--------|
| Reported `APP_VERSION` on rehearsal worker/API | `9f292f3f30a3b40faa7d0d253ab5d61bd6937c3f` (M14-B cost-control commit) |
| Actual image commit `RAILWAY_GIT_COMMIT_SHA` | **`fe46e22102596c02332b9ff8776309e70d7a6cbc`** (`docs(release): record M13-B3 Korapay redirect production promotion`) |
| Bypass mechanism | **Stale rehearsal image + false `APP_VERSION` env stamp.** Variable-only redeploys reused the pre-governor image. Compiled worker lacked acceptance modules and did **not** pass `AI_ACCEPTANCE_*` into `providerEnv`. |

### Precise omission

On the live worker image (`fe46e221`):

- `/app/packages/ai/dist` had **no** `acceptance-budget.js` / `acceptance-guard.js`
- `/app/apps/worker/src/ai` had **no** `acceptance-budget.prisma-store.ts`
- Compiled `ai-interpret.processor.js` only forwarded `AI_PROVIDER` / `OPENAI_*` / `AI_TIMEOUT_MS`
- `executeAiInterpretation` therefore always took the ungoverned `provider.interpret()` path
- `ai_acceptance_provider_calls` remained empty despite `AI_ACCEPTANCE_MODE=true` in Railway env

M14-B2 “deployed 9f292f3” was incorrect: the cost-control **commit existed**, but rehearsal services were **not rebuilt from it**. `APP_VERSION` was set independently and masked the skew (extends D-P2-003).

---

## Affected runtime

| Runtime | Incident state |
|---------|----------------|
| Rehearsal worker | Image SHA `fe46e221…` · Online during live call `79d3ac0d-…` |
| Rehearsal API | Same false `APP_VERSION` / same `RAILWAY_GIT_COMMIT_SHA=fe46e221…` |
| Production API/worker | Unchanged; AI vars ABSENT (not in incident path) |

Live interpretation **preserved** (not modified):

- Diagnostic `9d3d8514-c12c-4666-8598-50e1f1c92d3e`
- Run `79d3ac0d-f6a8-4153-9fd1-8a9207e32f59` · `SUCCEEDED` · `openai` / `gpt-4o-mini-2024-07-18`
- Version `07705b23-…` · 7 grounded / 0 unsupported
- Score still `INSUFFICIENT_DATA` / `overall_score=null`

---

## Historical usage reconciliation

| Item | Result |
|------|--------|
| Provider request count (app-visible) | **1** interpretation job completed |
| Input / output tokens | **UNVERIFIED** — not persisted on run/version; ledger empty; no OpenAI billing API probe (forbidden) |
| Model | `gpt-4o-mini-2024-07-18` |
| Estimated charge | **UNVERIFIED** (informal ceiling ≪ $5; not authoritative) |
| Provider billing records | **UNVERIFIED** — not retrieved |
| Ledger fabrication | **None** — no synthetic `ai_acceptance_provider_calls` row created |

Incident retained via existing audits `ai.interpretation_requested` / `ai.interpretation_completed` and this report.

---

## Corrective action (local RC)

1. **Fail closed for live OpenAI without governor**  
   - Env: `AI_PROVIDER=openai` requires `AI_ACCEPTANCE_MODE=true` (API + worker).  
   - Runtime: `executeAiInterpretation` / `run-ai-interpretation-job` refuse openai when acceptance is off (`AI_ACCEPTANCE_REQUIRED_FOR_OPENAI`) **before** any provider call.  
   - `assertLiveAiGovernorRuntimeAvailable()` before guarded interpret; deny with `AI_ACCEPTANCE_GOVERNOR_UNAVAILABLE` if dist omits governor.

2. **Boot-time governor verification**  
   - `assertWorkerAiGovernorBootstrap` / `assertApiAiGovernorBootstrap`  
   - When openai or acceptance mode is on: require governor exports **and** refuse boot if `APP_VERSION` ≠ `RAILWAY_GIT_COMMIT_SHA` (prevents repeating the false stamp).

3. **Dated model pricing** — `normalizeAcceptanceModelId` prices `gpt-4o-mini-2024-07-18` as `gpt-4o-mini`.

4. **Compiled verification script** — `scripts/verify-ai-governor-runtime.mjs` checks dist exports + worker/API wiring after build.

Mock remains allowed without the ledger for ordinary non-live flows.

---

## Test evidence (mocked; no billable calls)

| Suite | Result |
|-------|--------|
| `@opero/ai` unit tests | **169 PASS** (incl. ≤3 / ≤$5 / deny / concurrent / unknown price / dated model / governor runtime) |
| `@opero/worker` tests | **61 PASS** (incl. openai-without-acceptance denied pre-call; acceptance reserve/settle/timeout) |
| API `src/ai/**` vitest | **PASS** |
| API `env.test` (acceptance required for openai) | **PASS** |
| Typecheck ai / worker / api | **PASS** |
| Local worker+api build + `verify-ai-governor-runtime.mjs` | **PASS** |

Coverage mapping to Phase 5 checklist is provided by existing acceptance-budget/guard tests plus new fail-closed openai and governor-runtime tests (request 4 denied, retries consume allowance, concurrent caps, unknown pricing, missing ledger semantics via store, unsupported diagnostic, model deny, durable memory ledger across calls).

Existing interpretation `79d3ac0d-…` re-read on rehearsal: **unchanged**.

---

## Compiled-image verification

| Item | Value |
|------|--------|
| Dockerfile | `deploy/docker/Dockerfile.worker` |
| Local tag | `opero-worker-m14b4:local` |
| Image digest | **`sha256:6c6dcddb5033106e09b85b44b2a26e6740705b33b5aaab052657feee1f2c0919`** |
| Source base (git HEAD at build) | `8946fc72866fda2d74cbbdc4874764d868aa8b16` + uncommitted M14-B4 repair |
| In-image checks | acceptance-budget/guard/governor-runtime present; processor forwards `AI_ACCEPTANCE_*`; execute requires governor; prisma store present; `assertLiveAiGovernorRuntimeAvailable()` OK |

---

## Exact release SHA

**Not yet committed.** Local release candidate sits on dirty worktree atop `8946fc7…`.  
Owner must authorize a dedicated commit of the M14-B4 repair files; that commit SHA becomes the rehearsal deploy pin. Until then treat digest above as the verified local image artifact for this RC.

### Primary repair paths

- `packages/ai/src/governor-runtime.ts` (+ test)  
- `packages/ai/src/acceptance-budget.ts` / `index.ts`  
- `apps/worker/src/ai/execute-ai-interpretation.ts` (+ test)  
- `apps/worker/src/ai/ai-governor.bootstrap.ts` / `main.ts` / `config/env.ts`  
- `apps/api/src/ai/run-ai-interpretation-job.ts` / `ai-governor.bootstrap.ts` / `main.ts` / `config/env.ts` (+ test)  
- `scripts/verify-ai-governor-runtime.mjs`

---

## Rehearsal deployment prerequisites (owner-approved only)

1. Commit M14-B4 RC; note SHA.  
2. Deploy **API + worker** from that SHA (full image rebuild — not variable-only).  
3. Set `APP_VERSION` **equal to** `RAILWAY_GIT_COMMIT_SHA` (or unset `APP_VERSION` and rely on Railway SHA).  
4. Keep `AI_PROVIDER=mock` and `AI_ACCEPTANCE_MODE=false` until a new live auth window.  
5. Confirm migration `20261117180000_m14b_ai_acceptance_budget` remains applied (already on rehearsal from earlier work).  
6. Post-deploy SSH: `ls packages/ai/dist/acceptance-*.js`, `grep AI_ACCEPTANCE apps/worker/dist/ai/ai-interpret.processor.js`, `echo $RAILWAY_GIT_COMMIT_SHA`.  
7. Only then consider a separately authorized live re-probe.

---

## Verdict

**PASS** for local forensic identification, fail-closed governor repair, mocked acceptance evidence, and production-style worker image verification.  
**BLOCKED** for rehearsal/production deployment and any further live OpenAI spend until owner-approved rebuild from the repair SHA with matching version stamps.

**STOP FOR OWNER REVIEW.**
