# M14-B5 — GOVERNOR REHEARSAL DEPLOYMENT AND ACCEPTANCE

**Date:** 2026-11-17  
**Mode:** Commit M14-B4 repair → build/publish worker image → deploy **korapay-rehearsal worker only** → non-billable mock acceptance  
**Overall verdict:** **PASS**

No live OpenAI calls, production deployments, payment/checkout changes, public registration/uploads, or fabricated historical ledger entries were performed.

**STOP FOR OWNER REVIEW.**

---

## Executive summary

| Gate | Result |
|------|--------|
| Review + commit M14-B4 governor repair (no secrets / unrelated excluded) | **PASS** |
| Local worker image build + governor compile verification | **PASS** |
| Rehearsal isolation preflight (`AI_PROVIDER=mock`, `AI_ACCEPTANCE_MODE=false`, no pending live jobs) | **PASS** |
| Deploy corrected **worker only** to `korapay-rehearsal` | **PASS** |
| Runtime identity (image digest + Git SHA; not `APP_VERSION` alone) | **PASS** |
| Governor present + fail-closed wiring active | **PASS** |
| Budget ledger initialized (`ai_acceptance_provider_calls`) | **PASS** |
| Mock acceptance checklist (14/14) | **PASS** |
| Historical live request preserved / tokens+charge **UNVERIFIED** | **PASS** |
| Shutdown: mock + acceptance off; production unchanged | **PASS** |
| Live OpenAI re-probe | **BLOCKED** (separate authorization required) |

---

## Full release SHA

| Field | Value |
|-------|--------|
| Deployed release SHA | `69e0688353539663d3bc3ee7a0a6ac7dab3f9c37` |
| Subject | `chore(deploy): pin M14-B5 rehearsal worker rebuild marker` |
| Governor repair parent | `7ba4e1130ac349ea3f495fcbd57bc55167850dc3` — `fix(ai): fail closed when live OpenAI lacks the cost governor` |
| Base before repair | `8946fc72866fda2d74cbbdc4874764d868aa8b16` |
| Remote push | **Not performed** (avoids production auto-deploy risk) |

### Commit scope

**Included:** governor runtime + bootstraps; API/worker fail-closed OpenAI path; dated-model pricing; `verify-ai-governor-runtime.mjs`; `M14-B4-AI-GOVERNOR-RUNTIME-REPAIR.md`; DEFECT/MASTER ledger updates for B4; Dockerfile rebuild marker.

**Excluded (left uncommitted):** M11/M12/M14-A/phase-9 doc trees, diagnostics WIP, `AGENTS.md`, `test-results`, M14-B3 scripts, M13/M14-LIVE-PROVIDER doc churn.

**Secret scan:** no inline credentials in the committed repair diff.

---

## Full image digest

| Artifact | Digest |
|----------|--------|
| Local verified build (`opero-worker-m14b5:local`) from release source | `sha256:20731e9f76e730ed0b7865c8745d01dee2ffe5f3b9b066827c3480f1b1065e38` |
| Prior local RC cited in M14-B4 (pre-commit) | `sha256:6c6dcddb5033106e09b85b44b2a26e6740705b33b5aaab052657feee1f2c0919` |
| **Running rehearsal worker (release artifact)** | **`sha256:304d506189fddc09ccba87002da5147e901fab669d0eab407df107cfa93e4ad3`** |
| Previous defective rehearsal image commit | `fe46e221…` (superseded) |

### Image / entrypoint verification (local + running)

| Check | Result |
|-------|--------|
| `packages/ai/dist/governor-runtime.js` / `acceptance-budget.js` / `acceptance-guard.js` | **Present** |
| `apps/worker/dist/ai/ai-governor.bootstrap.js` | **Present** |
| `execute-ai-interpretation.js` invokes `assertLiveAiGovernorRuntimeAvailable` + `AI_ACCEPTANCE_REQUIRED_FOR_OPENAI` | **PASS** |
| `main.js` invokes `assertWorkerAiGovernorBootstrap` | **PASS** |
| `ai-interpret.processor.js` forwards `AI_ACCEPTANCE_*` | **PASS** |
| `assertLiveAiGovernorRuntimeAvailable()` in-container | **PASS** |
| Build uses committed source (Dockerfile marker pin) not stale `fe46e221` dist | **PASS** |

---

## Running deployment identity

| Field | Value |
|-------|--------|
| Environment | `korapay-rehearsal` only |
| Service | `opero-worker` |
| Initial rebuild deploy | `4dba816a-4ea8-45a0-b20c-a387090855aa` → **SUCCESS** |
| Current running deploy | `8456afe2-615d-4b83-a2a1-ee4cfb937070` → **SUCCESS** (same image; stamps applied) |
| Image digest | `sha256:304d506189fddc09ccba87002da5147e901fab669d0eab407df107cfa93e4ad3` |
| `APP_VERSION` | `69e0688353539663d3bc3ee7a0a6ac7dab3f9c37` |
| `RAILWAY_GIT_COMMIT_SHA` | `69e0688353539663d3bc3ee7a0a6ac7dab3f9c37` |
| API deploy | **Unchanged** (`f67bf901-…` @ 17:20:42Z) — not authorized |
| Method | Temporary watchPatterns expand → `railway up` worker → restore `__opero_auto_deploy_disabled__/**` → stamp vars with `--skip-deploys` + in-place `redeploy` (same digest) |

`APP_VERSION` alone was **not** treated as evidence; digest + SHA + in-image governor files were required.

---

## Governor activation evidence

| Evidence | Result |
|----------|--------|
| Compiled governor modules in running image | **Present** |
| Boot bootstrap wired | **Present** |
| Fail-closed OpenAI-without-acceptance path compiled | **Present** (`AI_ACCEPTANCE_REQUIRED_FOR_OPENAI`) |
| Processor forwards acceptance env into `providerEnv` | **Present** |
| Required budget ledger table | `ai_acceptance_provider_calls` **exists** |
| Live provider bypass of governor | **Blocked** when `AI_PROVIDER=openai` without acceptance (env + runtime asserts) |
| Unit regression | `@opero/ai` **169 PASS**; `@opero/worker` AI suite **61 PASS** |

---

## Mock acceptance results

Isolated in-process harness on the **running** worker image using `MemoryAcceptanceBudgetStore` + `MockAiProvider` (no billable calls; isolated fixture IDs; historical ledger not overwritten).

| Scenario | Result |
|----------|--------|
| Authorized synthetic request succeeds | **PASS** |
| Request four denied (cap 3) | **PASS** |
| Retries consume request allowance | **PASS** |
| Concurrency cannot exceed limits (3/8) | **PASS** |
| USD 5 cumulative budget enforced | **PASS** |
| Missing governor fails closed | **PASS** |
| Missing ledger fails closed (store/reserve semantics + table present) | **PASS** |
| Invalid diagnostic rejected | **PASS** |
| Unsupported model rejected | **PASS** |
| Worker restart preserves counters | **PASS** (isolated `M14B5_ISOLATED_RESTART_PROBE` row survived restart; then deleted) |
| Duplicate initiation cannot bypass accounting | **PASS** |
| Existing live interpretation unchanged | **PASS** (`79d3ac0d-…` still `SUCCEEDED` / `openai`) |

Harness summary: **14/14 PASS**.

---

## Budget ledger evidence

| Item | Value |
|------|--------|
| Table | `ai_acceptance_provider_calls` |
| Post-acceptance row count | **0** (probe cleaned; historical empty preserved) |
| Historical live call ledger row | **None** (not fabricated) |
| Durable store | `PrismaAcceptanceBudgetStore` + `pg_advisory_xact_lock` in image |

---

## Historical accounting status

| Item | Status |
|------|--------|
| Reported live requests | **1** — run `79d3ac0d-f6a8-4153-9fd1-8a9207e32f59` |
| Diagnostic | `9d3d8514-c12c-4666-8598-50e1f1c92d3e` |
| Model | `gpt-4o-mini-2024-07-18` |
| Historical token usage | **UNVERIFIED** |
| Historical charge | **UNVERIFIED** |
| Fabricated ledger entries | **None** |
| Cumulative campaign allowance impact | Historical live request consumes **≥1** slot of any future ≤3 request campaign |

---

## Production isolation

| Check | Result |
|-------|--------|
| Prod API last SUCCESS | `a3ee7293-…` @ **2026-11-17 15:46:36Z** (unchanged) |
| Prod worker AI / OpenAI vars | **Absent** |
| Prod API AI / OpenAI vars | **Absent** |
| Rehearsal API | Not redeployed |
| Git push to origin | **Not performed** |
| Payments / checkout / registration / uploads | **Unchanged** |

---

## Shutdown verification

| Check | Result |
|-------|--------|
| Rehearsal worker `AI_PROVIDER` | `mock` |
| Rehearsal worker `AI_ACCEPTANCE_MODE` | `false` |
| Rehearsal API `AI_PROVIDER` / `AI_ACCEPTANCE_MODE` | `mock` / `false` |
| Live OpenAI calls during this gate | **None** |
| Production | **Unchanged** |

---

## Remaining live AI authorization requirements

1. Explicit owner phrase for governed live OpenAI (e.g. `AUTHORIZE OPERO M14-B LIVE OPENAI ACCEPTANCE`).
2. Confirm OpenAI project spend ceiling ≤ **USD 5** (owner attestation).
3. Timed arm: `AI_PROVIDER=openai` + `AI_ACCEPTANCE_MODE=true` on rehearsal **worker** (and API only if separately authorized) with allowlisted synthetic diagnostic.
4. Treat historical ungoverned request as consuming ≥1 of the ≤3 campaign request slots (≤2 remaining unless owner resets policy).
5. Prefer also deploying the repaired **API** image before any live probe so API-side fail-closed matches worker (not done in M14-B5 — worker-only auth).
6. Immediate shutdown restore to `AI_PROVIDER=mock` + `AI_ACCEPTANCE_MODE=false` after the window.
7. Optional: push release SHA to origin once production deploy risk is explicitly accepted or remains watchPattern-gated.

---

## Verdict

**PASS** — M14-B4 fail-closed governor repair is committed (`7ba4e11…`), pinned as release `69e0688…`, published as rehearsal worker image `sha256:304d5061…`, runtime SHA stamps match, mock acceptance **14/14**, historical live request preserved with **UNVERIFIED** tokens/charge, and production remains untouched. Live OpenAI remains **BLOCKED**.

**STOP FOR OWNER REVIEW.**
