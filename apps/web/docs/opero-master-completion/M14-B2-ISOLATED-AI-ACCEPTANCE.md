# M14-B2 — ISOLATED AI ACCEPTANCE DEPLOYMENT

**Date:** 2026-11-17  
**Mode:** Local release candidate + isolated `korapay-rehearsal` deployment only  
**Overall verdict:** **PASS** (cost-control RC committed, mocked acceptance verified, rehearsal deployed with mock AI / acceptance mode off)

No live OpenAI calls, billable AI requests, production deployments, production migrations, payment activity, or infrastructure purchases were performed.

**STOP FOR OWNER REVIEW.**

---

## Executive summary

| Gate | Result |
|------|--------|
| Uncommitted M14-B audit (no credentials / no unrelated code in RC) | **PASS** |
| Local commit of reviewed cost-control changes | **PASS** |
| AI / worker / API regression | **PASS** |
| Atomic reservation + budget caps (mocked) | **PASS** |
| Synthetic diagnostic allowlist | **PASS** |
| `AI_ACCEPTANCE_MODE=false` by default | **PASS** |
| Isolated rehearsal deploy (API + worker) | **PASS** |
| Mocked cost-control acceptance (request 4 / concurrency / retries) | **PASS** |
| Production AI configuration unchanged | **PASS** |
| Live OpenAI execution | **BLOCKED** (credentials + owner authorization) |

---

## Full release SHA

| Field | Value |
|-------|--------|
| Release candidate | `9f292f3f30a3b40faa7d0d253ab5d61bd6937c3f` |
| Commit subject | `feat(ai): add M14-B acceptance-mode cost controls` |
| Parent | `a16495058e0415d92e7da10f849a3a3fbf3c611c` |
| Remote | **Not pushed** (avoids production auto-deploy risk) |
| Method | Local commit + `railway up` to `korapay-rehearsal` only |

### Audit / commit scope

**Included in RC:** `@opero/ai` acceptance budget/guard + tests; API/worker wiring + Prisma store; env validation; migration `20261117180000_m14b_ai_acceptance_budget`; `M14-B-LIVE-AI-COST-CONTROLS.md`; `M14-B-LIVE-AI-ACCEPTANCE-PREFLIGHT.md`.

**Excluded (left uncommitted / stashed):** M14-A docs, phase-9 audit tree, diagnostics comment/fixture WIP, defect-register/ledger M14-A notes, `apps/web/test-results`, unrelated AGENTS.md.

**Secret scan:** no inline API keys, tokens, or private key material in the committed diff.

---

## Deployment evidence

| Field | Value |
|-------|--------|
| Environment | `korapay-rehearsal` only |
| API deploy ID | `d7b7ed6d-fbbd-4c26-a1de-dea84a1820bf` → **SUCCESS** |
| Worker deploy ID | `8fa1d8ed-2b30-4ecb-b7e7-f382e3497ba5` → **SUCCESS** |
| Method | `railway up -e korapay-rehearsal -s opero-api|opero-worker -d -y` |
| `APP_VERSION` (API+worker) | `9f292f3f30a3b40faa7d0d253ab5d61bd6937c3f` |
| Public API | `https://opero-api-korapay-rehearsal.up.railway.app` |
| Health | `GET /api/v1/health` → **200** `status=ok` `version=9f292f3…` |
| Ready | `GET /api/v1/ready` → **200** database/redis/storage **ok** |
| Migrations | `prisma migrate status` via SSH → **16** migrations, **Database schema is up to date!** (includes `20261117180000_m14b_ai_acceptance_budget`) |
| Rehearsal AI env | `AI_PROVIDER=mock`; `OPENAI_*` **absent**; `AI_ACCEPTANCE_MODE` **unset** (defaults false) |

### Production isolation proof

| Check | Result |
|-------|--------|
| Prod API last SUCCESS deploy | `a3ee7293-…` at **2026-11-17 15:46:36Z** (before this gate; unchanged) |
| Prod `APP_VERSION` | `31749a375ae5d7a89a66fc6dba05636988429ce3` (unchanged) |
| Prod `AI_*` / `OPENAI_*` | **Absent** (still mock-by-default) |
| Git push | **Not performed** |

---

## Test results

| Suite | Result |
|-------|--------|
| `pnpm --filter @opero/ai test` | **167 passed** |
| `pnpm --filter @opero/worker test -- src/ai/` | **60 passed** |
| `apps/api` `vitest run src/ai/` | **10 passed** |
| Focused acceptance scenarios (default-off, 4th reject, concurrency, retries, model/diagnostic deny) | **PASS** (unit + post-commit node harness on RC build) |

---

## Cost-control acceptance

| Scenario | Evidence |
|----------|----------|
| Default off | `parseAcceptanceBudgetConfig({})` → `enabled=false`; rehearsal env has no `AI_ACCEPTANCE_MODE` |
| Request 4 rejected | Cap 3 → 4th call throws request-cap |
| Concurrency cannot exceed cap | 8 parallel → exactly 3 fulfilled |
| Retries consume allowance | 3 TIMEOUTs → count=3; next denied |
| Synthetic diagnostic allowlist | Foreign UUID → `AI_ACCEPTANCE_DIAGNOSTIC_DENIED` |
| Model allowlist | `gpt-4o` → `AI_ACCEPTANCE_MODEL_DENIED` |
| Spend ceiling | Micro-USD reservation before provider call; spend-cap path covered in unit suite |
| Atomic reservation | Memory mutex + Prisma `pg_advisory_xact_lock` (code path in RC) |

Deployed rehearsal keeps **mock provider** and **acceptance mode off** so no billable provider traffic occurs while the governor code + ledger migration are live in isolation.

---

## Credential requirements (for a future live probe — not performed)

| Variable | Requirement |
|----------|-------------|
| `AI_ACCEPTANCE_MODE` | `true` only for the timed isolated window |
| `AI_ACCEPTANCE_DIAGNOSTIC_IDS` | Synthetic diagnostic UUID(s) only |
| `AI_ACCEPTANCE_MAX_PROVIDER_REQUESTS` | `≤3` |
| `AI_ACCEPTANCE_MAX_SPEND_USD` | `≤5` |
| `OPENAI_MODEL` | Must be `gpt-4o-mini` when acceptance mode is on |
| `AI_MAX_RETRIES` | `≤2` when acceptance mode is on |
| `AI_PROVIDER` / `OPENAI_API_KEY` | Set only in isolated env; never in docs/logs/git |
| Provider project budget | Owner attestation ≤$5 before live calls |

---

## Remaining live-provider blockers

1. Owner authorization phrase for live OpenAI (e.g. `AUTHORIZE OPERO M14-B LIVE OPENAI ACCEPTANCE`)  
2. OpenAI credentials provisioned **only** in isolated env  
3. Provider-side spend limit attestation  
4. Synthetic diagnostic present/allowlisted in the chosen env  
5. Timed enable of acceptance mode + openai; immediate restore to mock + mode off  
6. Optional: push RC to origin once production deploy risk is explicitly accepted or gated  

---

## Verdict

**PASS** — M14-B cost controls are committed as `9f292f3…`, regression-tested, and deployed to `korapay-rehearsal` with mock AI and acceptance mode default-off. Production AI configuration and deploys were not changed. Live OpenAI remains **BLOCKED**.

**STOP FOR OWNER REVIEW.**
