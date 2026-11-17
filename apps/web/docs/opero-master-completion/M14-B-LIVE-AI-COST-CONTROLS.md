# M14-B — LIVE AI COST-CONTROL HARDENING

**Date:** 2026-11-17  
**Mode:** Autonomous LOCAL development + mocked non-billable testing only  
**Overall verdict:** **PASS** (application-side controls implemented and verified under mock)

No live OpenAI calls, production environment changes, GitHub push, deployments, payments, or infrastructure purchases were performed.

**STOP FOR OWNER REVIEW.**

---

## Executive summary

| Area | Result |
|------|--------|
| Acceptance mode default-off | **PASS** (`AI_ACCEPTANCE_MODE=false`) |
| Max 3 provider requests (incl. retries) | **PASS** (atomic ledger) |
| Max cumulative spend USD 5 | **PASS** (micro-USD reservation) |
| Per-request input/output token caps | **PASS** |
| Model allowlist `gpt-4o-mini` only | **PASS** |
| Synthetic diagnostic allowlist | **PASS** |
| Pre-request budget enforcement | **PASS** |
| Atomic reservation (concurrency-safe) | **PASS** (memory mutex + Prisma advisory lock) |
| Usage reconciliation after response | **PASS** |
| Fail-closed on missing usage/price | **PASS** |
| No expensive-model fallback | **PASS** |
| Explicit attempt audits | **PASS** |
| Production AI config unchanged | **PASS** (local only; mode off by default) |
| Live OpenAI execution | **BLOCKED** (credentials + owner authorization still required — see M14-B preflight) |

---

## Exact local SHA

| Field | Value |
|-------|--------|
| Git HEAD | `a16495058e0415d92e7da10f849a3a3fbf3c611c` |
| Branch | `main` (ahead of `origin/main` by 1; M14-B cost-control work **uncommitted** in working tree) |
| Scope | Local workspace only — **not pushed** |

---

## Controls implemented

| # | Control | Mechanism |
|---|---------|-----------|
| 1 | Dedicated acceptance mode | `AI_ACCEPTANCE_MODE` (API + worker env); default **false** |
| 2 | ≤3 provider requests | `AI_ACCEPTANCE_MAX_PROVIDER_REQUESTS` (max 3); ledger counts RESERVED+SETTLED |
| 3 | ≤ USD 5 spend | `AI_ACCEPTANCE_MAX_SPEND_USD` (max 5); micro-USD estimates + settle |
| 4 | Token limits | `AI_ACCEPTANCE_MAX_INPUT_TOKENS` / `AI_ACCEPTANCE_MAX_OUTPUT_TOKENS` |
| 5 | Model allowlist | Hard-coded `gpt-4o-mini`; env reject + runtime deny |
| 6 | Synthetic diagnostic allowlist | `AI_ACCEPTANCE_DIAGNOSTIC_IDS` (required when mode on) |
| 7 | Pre-request enforcement | `validateAcceptancePreflight` + `store.reserve` before `provider.interpret` |
| 8 | Atomic reservation | `MemoryAcceptanceBudgetStore` mutex; `PrismaAcceptanceBudgetStore` + `pg_advisory_xact_lock` |
| 9 | Usage reconciliation | Settle with provider `usage` → actual micro-USD |
| 10 | Fail-closed | Missing usage / unknown price / model mismatch → deny + consume attempt |
| 11 | No expensive fallback | Substitution to non-allowlisted returned model → deny |
| 12 | No production customer data | Allowlist forces synthetic diagnostic IDs only |
| 13 | Retries consume allowance | Failed/timeout attempts settle as consumed; queue `AI_MAX_RETRIES≤2` when mode on |
| 14 | No secrets in logs/audits | Audit metadata: callId, tokens, micro-USD, codes only |
| 15 | Explicit audits | `ai.acceptance_provider_call_{reserved,settled,failed,denied}` on every attempt |

### Key code

- `packages/ai/src/acceptance-budget.ts` — config, pricing, memory store  
- `packages/ai/src/acceptance-guard.ts` — reserve → interpret → settle  
- `apps/worker|api/.../acceptance-budget.prisma-store.ts` — durable ledger  
- `packages/database/prisma/migrations/20261117180000_m14b_ai_acceptance_budget/`  
- Wired in `executeAiInterpretation` / `AiService.createInterpretation` / worker processor  

---

## Testing (mocked provider)

### Commands run

| Suite | Command | Result |
|-------|---------|--------|
| `@opero/ai` unit | `pnpm --filter @opero/ai test` | **167 passed** |
| Worker AI | `pnpm --filter @opero/worker test -- src/ai/` | **60 passed** |
| API AI | `pnpm exec vitest run src/ai/` (in `apps/api`) | **10 passed** |
| Typecheck | `@opero/ai`, `@opero/worker`, `@opero/api` | **PASS** |
| Build | `@opero/ai`, `@opero/worker`, `@opero/api` | **PASS** |

### Required scenarios (`packages/ai/src/acceptance-budget.test.ts` + worker execute tests)

| Scenario | Evidence |
|----------|----------|
| Request 4 rejected | Cap=3; 4th `interpretWithAcceptanceGuard` throws request-cap CONFIG |
| Concurrent requests cannot exceed cap | 8 parallel calls → exactly 3 fulfilled |
| Retries consume allowance | 3 TIMEOUTs → count=3; further call denied |
| Oversized prompts rejected | `AI_ACCEPTANCE_INPUT_TOO_LARGE` before reserve |
| Model substitution denied | Returned `gpt-4o` → `AI_ACCEPTANCE_MODEL_SUBSTITUTION` |
| Unknown pricing / non-allowlisted model | Fail-closed preflight; zero ledger rows |
| Provider timeout recorded | Ledger `errorCode=TIMEOUT` + failed audit |
| No production AI configuration changed | `AI_ACCEPTANCE_MODE` default false; availability exposes `acceptanceMode: false`; no Railway/prod edits in this gate |

---

## Budget enforcement evidence

- **Reservation:** estimated input tokens from packed prompt + reserved output = `maxOutputTokens`; cost from `AI_ACCEPTANCE_MODEL_PRICES_USD_PER_MTOK` for `gpt-4o-mini` only (`$0.15` / `$0.60` per 1M).  
- **Atomicity:** memory store serializes via promise chain; Prisma store uses transaction-scoped `pg_advisory_xact_lock(hashtext('ai-acceptance-budget'))`.  
- **Reconciliation:** successful calls settle actual tokens/cost; failures still consume the reserved estimate so retries cannot bypass caps.  
- **API gate:** when mode on, non-allowlisted diagnostic → `400 AI_ACCEPTANCE_DIAGNOSTIC_DENIED`; wrong model → `400 AI_ACCEPTANCE_MODEL_DENIED`; queue attempts clamped to acceptance request max.

---

## Credential configuration requirements

**Do not place secrets in docs, chat, git, or logs.**

| Variable | Acceptance requirement |
|----------|------------------------|
| `AI_ACCEPTANCE_MODE` | `true` only for the isolated window |
| `AI_ACCEPTANCE_DIAGNOSTIC_IDS` | Comma-separated synthetic diagnostic UUID(s) (e.g. `ad64efd5-a29d-4e33-a608-2512d054310d`) |
| `AI_ACCEPTANCE_MAX_PROVIDER_REQUESTS` | `≤3` (default 3) |
| `AI_ACCEPTANCE_MAX_SPEND_USD` | `≤5` (default 5) |
| `AI_ACCEPTANCE_MAX_INPUT_TOKENS` | default `12000` |
| `AI_ACCEPTANCE_MAX_OUTPUT_TOKENS` | default `4000` |
| `AI_PROVIDER` | `openai` only when owner authorizes live probe |
| `OPENAI_API_KEY` | Secret via env store only |
| `OPENAI_MODEL` | **Must be** `gpt-4o-mini` when acceptance mode is on |
| `AI_MAX_RETRIES` | **Must be ≤2** when acceptance mode is on |
| `AI_SHARE_STRUCTURED_CONTEXT` | `true` for the probe |

Boot validation rejects acceptance mode without diagnostic IDs, non-`gpt-4o-mini` model, or `AI_MAX_RETRIES>2`.

---

## Isolated deployment requirements

| Requirement | Guidance |
|-------------|----------|
| Prefer | Local / `korapay-rehearsal` — **not** production AI env flips |
| DB | Apply migration `20261117180000_m14b_ai_acceptance_budget` on the **isolated** database only |
| Prod | Leave `AI_ACCEPTANCE_MODE` unset/false; keep `AI_PROVIDER=mock`; do not add OpenAI keys |
| After probe | Restore mock provider; remove key; set `AI_ACCEPTANCE_MODE=false` |
| Customer data | Forbidden — synthetic allowlisted diagnostic only |

---

## Remaining authorization gates (live M14-B)

Still **BLOCKED** until owner explicitly authorizes live execution (separate phrase / gate), including:

1. OpenAI project credentials provisioned in the **isolated** environment only  
2. Owner attestation of provider-side spend limit aligned with ≤$5  
3. Explicit authorization phrase for live OpenAI calls (not granted in this hardening gate)  
4. Migration applied on the chosen isolated DB  
5. Post-run restore checklist (mock + mode off + key removal)

See also: `M14-B-LIVE-AI-ACCEPTANCE-PREFLIGHT.md`.

---

## Restrictions observed

- No live provider calls  
- No production environment variable changes  
- No GitHub push  
- No deployments  
- No payments / infrastructure purchases  

**STOP FOR OWNER REVIEW.**
