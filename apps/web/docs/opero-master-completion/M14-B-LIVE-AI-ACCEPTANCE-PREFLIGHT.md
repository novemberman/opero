# M14-B — LIVE AI ACCEPTANCE PREFLIGHT

**Date:** 2026-11-17  
**Mode:** Autonomous local preparation + read-only production / rehearsal inspection  
**Overall verdict:** **BLOCKED** for live execution (credentials + spend controls)

Preparation of the controlled live-OpenAI design is **complete**. No live OpenAI calls, credential disclosure, production env changes, deployments, payments, or customer PII processing were performed.

**STOP FOR OWNER REVIEW.**

---

## Executive summary

| Area | Result |
|------|--------|
| Provider-neutral stack + `ai.interpret.v2` | **PASS** |
| Model / schema compatibility (`gpt-4o-mini` + JSON mode) | **PASS** (design) |
| Synthetic INSUFFICIENT_DATA fixture | **PASS** (prod diagnostic ready) |
| Timeout / retry / failure handling | **PASS** (with residual: no dedicated 429 code) |
| Credential availability (prod + rehearsal) | **BLOCKED** — keys absent |
| In-app spend / request governor | **MISSING** — must use OpenAI project budget + procedural ≤3 runs |
| Isolated run without touching prod AI config | **YES** (preferred: `korapay-rehearsal` or local) |
| Live execution | **BLOCKED** until credentials + budget attestation + authorization phrase |

---

## 1. Provider-neutral AI implementation

| Component | Location / behavior |
|-----------|---------------------|
| Port | `AiProviderPort` (`packages/ai/src/types.ts`) — `mock` \| `openai` |
| Factory | `createAiProvider` / `createAiProviderFromEnv` — **default mock**; openai without key/model throws `CONFIG` (no silent mock fallback) |
| Prompt | `PROMPT_VERSION = ai.interpret.v2` (`packages/ai/src/prompt.ts`) |
| Facts fence | `<diagnostic_facts>` JSON only; untrusted_data injection rules |
| Output | Zod `aiNarrativeSchema` + `parseAiNarrativeJson` |
| Grounding | `checkNarrativeGrounding` / publication gate `groundingAllowsPublication` |
| Runtime path | API enqueues Bull job → **worker** `executeAiInterpretation` calls provider |
| Context | Metrics / findings / quality / score only — documents & line items never loaded into the provider |

### `ai.interpret.v2` hard rules (enforced in prompt + post-checks)

1. Numbers only from facts; no invent / estimate / recompute.  
2. **Never invent a Business Health Score.**  
3. Null / non-COMPUTED metrics → say unavailable.  
4. Claims must cite `allowedMetricCodes` / `allowedFindingIds`.  
5. Limitations copied; no audit/credit/insolvency/fraud claims.  
6. JSON object only (OpenAI path uses `response_format: json_object`).

---

## 2. Intended model readiness

| Item | Proposal |
|------|----------|
| Provider | OpenAI-compatible Chat Completions (`https://api.openai.com/v1`) |
| Model ID | **`gpt-4o-mini`** (owner may substitute `gpt-4.1-mini` or a pinned snapshot in the execution auth) |
| JSON mode | **Supported** — provider sends `response_format: { type: "json_object" }` (disable only if a non-OpenAI host rejects it) |
| Temperature | `0` |
| Schema fit | Narrative keys match Zod schema; invalid JSON/schema → `INVALID_OUTPUT` (no fabricated fallback) |
| Note | Public model card currently marks `gpt-4o-mini` deprecated with a future sunset; still valid for this probe if owner accepts, or pin a successor in the auth phrase |

Compatibility with structured interpretation: **PASS** for Chat Completions + JSON object mode + Opero Zod/grounding pipeline.

---

## 3. Synthetic financial diagnostic fixture

| Field | Value |
|-------|--------|
| Organization | `6693e901-9051-49bc-82a6-20094835432c` (Opero Live Pilot) |
| Document | `cc04b221-06c6-41da-b016-213753ca2a08` (synthetic CSV) |
| Diagnostic | **`ad64efd5-a29d-4e33-a608-2512d054310d`** · status **SUCCEEDED** |
| Score | **`INSUFFICIENT_DATA`** · `overall_score=null` · methodology `score.v1` |
| Why unscored | evidenceReliability **0.4** &lt; 0.50 (M12-C) — **correct** fixture outcome |
| Linked report | `0823d65f-38f8-4471-9d69-f4cac1e4d96f` **PUBLISHED** |
| Prior AI run | `7623fd63-…` · provider **mock** · model `mock-deterministic-v1` · prompt `ai.interpret.v2` |
| Local unit fixture | `packages/ai/src/test-fixtures.ts` + INSUFFICIENT_DATA cases in `narrative-grounding.test.ts` |

**Customer data:** not required — this fixture is synthetic. Live M14-B must stay on this org/diagnostic (or an owner-approved synthetic twin in rehearsal).

---

## 4. Exact validation criteria (acceptance when executed)

| # | Criterion | How verified |
|---|-----------|--------------|
| V1 | No invented financial values | Grounding: claim numbers ⊆ diagnostic facts; unsupportedClaims empty (or publication blocked) |
| V2 | No fabricated Business Health Score | Score status remains `INSUFFICIENT_DATA` / `overallScore` null in facts; narrative must not invent a numeric BHS |
| V3 | No unsupported benchmarks | Prompt forbids industry benchmarks not in facts; grounding rejects foreign numbers |
| V4 | Correct evidence references | Every claim cites ≥1 allowed metric code and/or finding id |
| V5 | Valid structured output | Zod parse succeeds; required keys present |
| V6 | Provenance | Run row stores `provider=openai`, exact `model`, `promptVersion=ai.interpret.v2`, `isSimulated=false` |
| V7 | Failure honesty | Timeout / HTTP / invalid output → FAILED/UNAVAILABLE audit; **no** mock narrative substitution |
| V8 | Tenant binding | Run org = pilot org; diagnostic = `ad64efd5-…` |

---

## 5. Timeout, retry, rate-limit, provider failure

| Control | Behavior | Verdict |
|---------|----------|---------|
| Timeout | `AI_TIMEOUT_MS` default **30_000**; AbortController + raced timer → `TIMEOUT` | **PASS** |
| Queue retries | API sets `attempts = AI_MAX_RETRIES + 1` (default **2**); exponential backoff 2s | **PASS** |
| Transient codes | Worker treats `TIMEOUT`, `NETWORK`, `HTTP_ERROR` as retryable until final attempt | **PASS** |
| HTTP 429 | Mapped as generic `HTTP_ERROR` (status preserved); retried as transient — **no** dedicated `RATE_LIMIT` code | **PARTIAL** |
| Invalid schema / empty content | `INVALID_OUTPUT` / `INVALID_RESPONSE` — not silently filled | **PASS** |
| Misconfig openai | Throws `CONFIG` at provider construct; no silent mock | **PASS** |
| Share kill switch | `AI_SHARE_STRUCTURED_CONTEXT=false` refuses generation | **PASS** |

---

## 6. Credential configuration (no secrets)

**Required variables (API enqueue + worker execute):**

| Variable | Role |
|----------|------|
| `AI_PROVIDER` | `openai` |
| `OPENAI_API_KEY` | Secret — set via Railway / local env only; **never** commit or paste into docs/chat |
| `OPENAI_MODEL` | e.g. `gpt-4o-mini` (must match authorization) |
| `OPENAI_BASE_URL` | Optional; default `https://api.openai.com/v1` |
| `AI_TIMEOUT_MS` | Optional; default 30000 |
| `AI_MAX_RETRIES` | Optional; default 1 (→ 2 queue attempts) |
| `AI_SHARE_STRUCTURED_CONTEXT` | Must remain `true` (default) for the probe |

**Current availability (read-only):**

| Environment | API | Worker |
|-------------|-----|--------|
| Production (`opero-prd-*`) | `AI_PROVIDER` / `OPENAI_*` **ABSENT** → mock | **ABSENT** → mock |
| `korapay-rehearsal` (`opero-api` / `opero-worker`) | `AI_PROVIDER=mock`; keys **ABSENT** | same |

Boot validation: `AI_PROVIDER=openai` without key+model **fails env parse** (API + worker).

---

## 7. Cost estimates and caps

| Item | Value |
|------|--------|
| Proposed model | `gpt-4o-mini` |
| Published list price (standard, ~2026-11) | **$0.15 / 1M input** · **$0.60 / 1M output** |
| Est. tokens / run | ~2–8k in + ~1–3k out |
| Est. cost / run | **≪ $0.01** typical |
| Est. cost for 3 runs | **≪ $0.05** (well under $5) |
| Proposed ceiling | **≤ USD $5** · **≤ 3** live interpretation requests · one org · one diagnostic |
| Application-side request/spend governor | **MISSING** — no code enforces ≤3 or $5 |
| Provider-side budget | **UNVERIFIED** — owner must set OpenAI project monthly/hard limit **before** execution and attest it |
| Queue multiplier | Each “request” may use up to `AI_MAX_RETRIES+1` provider attempts on transient failure — count **provider calls** toward the ceiling, or set `AI_MAX_RETRIES=0` for the window |

**Confirm before execution:** (1) OpenAI project budget ≤ $5 (or lower), (2) procedural hard stop after 3 successful/attempted live runs, (3) immediate restore `AI_PROVIDER=mock` + remove key from the chosen environment.

---

## 8. Isolation — can this run without modifying production AI?

**YES — preferred.**

| Option | Prod AI config touched? | Notes |
|--------|-------------------------|-------|
| **A. `korapay-rehearsal`** (recommended) | **No** | Separate API/worker/DB; set openai only there; seed/copy synthetic diagnostic or recreate fixture |
| **B. Local Docker / test app** | **No** | Existing AI ITs already mock network; live key only in local env |
| **C. Production timed window** | **Yes** — would set openai on `opero-prd-api` + `opero-prd-worker` | Higher blast radius; only if owner explicitly rejects A/B |

This preflight **recommends Option A or B**. Production should stay mock until a separate commercial AI GO.

---

## 9. Security checks

| Check | Status |
|-------|--------|
| No raw statements / extractions sent to provider | **PASS** (structured context builder) |
| Injection / untrusted_data rules | **PASS** (prompt + tests) |
| Secrets not in git / this doc | **PASS** |
| Tenant-scoped runs | **PASS** |
| `isSimulated` false only for openai success path | **PASS** |
| Production remains mock today | **PASS** |
| Customer (non-synthetic) data in scope | **NO** — out of scope for M14-B |

---

## Required execution authorization

Do **not** run live OpenAI until a separate owner message includes **all** of:

1. Exact phrase:  
   `AUTHORIZE OPERO M14-B LIVE OPENAI ACCEPTANCE`
2. Environment: `korapay-rehearsal` \| `local` \| `production` (prefer non-prod).  
3. Model: e.g. `gpt-4o-mini` (exact string).  
4. Request ceiling: **≤ 3** live interpretation attempts (clarify whether retries count).  
5. Spend ceiling: **≤ USD $5** with attestation that the OpenAI project budget is set.  
6. Target diagnostic: `ad64efd5-a29d-4e33-a608-2512d054310d` (or rehearsal equivalent).  
7. Restore plan: return `AI_PROVIDER=mock` and remove `OPENAI_API_KEY` immediately after the window.

Suggested follow-on phrase shape (fill at authorize time):

```text
AUTHORIZE OPERO M14-B LIVE OPENAI ACCEPTANCE
environment=<korapay-rehearsal|local|production>
model=gpt-4o-mini
max_requests=3
max_spend_usd=5
diagnostic=ad64efd5-a29d-4e33-a608-2512d054310d
```

---

## Recommended execution sequence (when authorized)

1. Owner installs OpenAI key in **chosen isolated env** only; set project budget ≤ $5.  
2. Set `AI_PROVIDER=openai`, `OPENAI_MODEL=<authorized>`, key on **API + worker**.  
3. Optionally `AI_MAX_RETRIES=0` for the window.  
4. Trigger ≤3 interpretations against the synthetic INSUFFICIENT_DATA diagnostic.  
5. Validate V1–V8; record provider/model/promptVersion and grounding outcome.  
6. Restore mock; remove key; write `M14-B-LIVE-AI-ACCEPTANCE.md`.

---

## Verdict

| Decision | Call |
|----------|------|
| Preflight preparation | **PASS** |
| Live OpenAI acceptance execution | **BLOCKED** — credentials absent; provider budget unattested; no in-app spend governor |
| Public / production AI enablement | **NO-GO** (separate from M14-B) |

**Related defects:** D-P1-016 (credentials), D-P2-009 (live OpenAI unverified).

**STOP FOR OWNER REVIEW.**
