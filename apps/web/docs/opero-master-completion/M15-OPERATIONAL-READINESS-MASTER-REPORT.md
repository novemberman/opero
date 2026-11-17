# M15 — Operational Readiness Master Report

**Date:** 2026-11-17  
**Program:** Restricted 3–5 business pilot readiness (evidence-backed)  
**Source SHA (committed tip):** `27bb347c543f425c102e128075e63d7c77b9ff80`  
**Uncommitted:** M15 docs, `ops-monitoring` + `settlement-reconciliation` helpers, `deploy/ops/*` templates, worker pino redact parity (plus prior untracked M14 docs in workspace)

**Commercial readiness:** **NOT DECLARED**

**STOP FOR OWNER REVIEW.**

---

## 1. Executive verdict

Opero has **local operational-readiness foundations** for monitoring taxonomy, Korapay multi-layer reconciliation helpers, production AI rollout templates, data-protection procedures, customer ops playbooks, and a restricted-pilot scorecard. M14 technical acceptance (live ₦100 collection/fulfil; governed rehearsal AI) is preserved and not re-claimed as commercial GO.

**Production remains closed** for public registration, emergency-gated uploads/checkout, live pilot, and production AI. Merchant settlement batch and bank payout for `opero_6c6ee737…` stay **UNVERIFIED**. External monitors and alert destinations are **not activated**.

| Gate | Verdict |
|------|---------|
| **M15 LOCAL READINESS** | **PARTIAL** |
| **PRODUCTION PILOT READINESS** | **NO-GO** |

---

## 2. Six-workstream status

| WS | Deliverable | Local status | Production / external |
|----|-------------|--------------|------------------------|
| 1 Monitoring & alerting | `M15-01-MONITORING-AND-ALERTING.md` | **PASS** helpers + templates + unit tests | Alert destinations **NOT WIRED** |
| 2 Korapay reconciliation | `M15-02-KORAPAY-RECONCILIATION.md` | **PASS** layer helpers + daily report builder | Settlement/payout **UNVERIFIED** |
| 3 Production AI safety | `M15-03-PRODUCTION-AI-SAFETY.md` | **PASS** plan + env template | Prod AI **OFF**; governor deploy **NOT DONE** |
| 4 Data protection & recovery | `M15-04-DATA-PROTECTION-AND-RECOVERY.md` | **PASS** docs; retention dry-run exists | PITR/backup **UNVERIFIED**; hard purge **OFF** |
| 5 Customer operations | `M15-05-CUSTOMER-OPERATIONS.md` | **PASS** playbooks/templates | No customers invited |
| 6 Restricted pilot | `M15-06-RESTRICTED-PILOT-READINESS.md` | Scorecard complete | Activation **NO-GO** |

---

## 3. Evidence and test results

### Read-only production baseline (2026-11-17)

| Probe | Result |
|-------|--------|
| `GET …/api/v1/health` | **ok** · version stamp `31749a375ae5d7a89a66fc6dba05636988429ce3` |
| `GET …/api/v1/ready` | **ready** · database/redis/storage **ok** |
| Public registration / live pilot / prod AI | Remain **disabled** per M14 posture (not flipped this program) |
| Emergency uploads + checkout | Remain **disabled** (emergency ON) |

### Local quality gates (mock providers; no live spend)

| Suite | Result |
|-------|--------|
| `@opero/shared` test | **19/19 PASS** (includes ops-monitoring) |
| `@opero/payments` test | **32/32 PASS** (includes settlement-reconciliation) |
| `@opero/ai` test | **169/169 PASS** |
| API focused: health, ops, checkout mock-settle | **8/8 PASS** |
| API billing integration (mock Korapay / idempotency) | **14/14 PASS** |
| `@opero/shared` / `payments` / `ai` typecheck | **PASS** |
| `@opero/payments` / `ai` lint | **PASS** |
| `@opero/shared` lint (`ops-monitoring`) | **PASS** after escape fix; pre-existing `processing-progress.ts` issues may remain in full-package lint |
| Full API suite / turbo build | **Not run** (time-boxed; noted) |
| Live OpenAI / live Korapay charges | **Not performed** (forbidden) |

### Prior M14 evidence retained

- Collection+fulfil: `opero_6c6ee737de014c8a9e57fdf63275604b` — gross ₦100 / fee ₦1.61 / net ₦98.39  
- Governed AI rehearsal release `69e0688…` — campaign **2/3**; second ledger ~**USD 0.001042**; first historical tokens/cost **UNVERIFIED**

---

## 4. Source SHA and uncommitted changes

| Item | Value |
|------|-------|
| Git tip | `27bb347c543f425c102e128075e63d7c77b9ff80` (`docs(release): record M14-B5 governor rehearsal acceptance`) |
| M15 code additions (uncommitted) | `packages/shared/src/ops-monitoring.ts(+test)`, `packages/payments/src/settlement-reconciliation.ts(+test)`, exports |
| M15 ops templates | `deploy/ops/alert-rules.template.yaml`, `dashboard-spec.md`, runbooks, `production-ai-rollout.template.env` |
| M15 docs | `M15-01` … `M15-06`, this master report |
| Other workspace dirt | Prior M14/M12 untracked docs; minor unrelated diagnostics fixture edits — **not** claimed as M15 scope |

---

## 5. New migrations and dependencies

| Migration | Purpose | Local apply | Production apply |
|-----------|---------|-------------|------------------|
| `20261117180000_m14b_ai_acceptance_budget` | `ai_acceptance_provider_calls` ledger | Pending on some local DBs | **NOT AUTHORIZED** / **UNVERIFIED** on prod |
| `20261117120000_m6_report_generate_entitlement` | Report generate entitlement | May be pending on some local DBs | Historical deploy path — do not re-apply blindly |

**No new npm dependencies** added for M15 helpers.

**Infrastructure changes:** none applied. Monitoring vendor purchase: none.

---

## 6. Production readiness gaps

1. Governor release ≥`69e0688` not deployed to **production** API/worker.  
2. AI acceptance budget migration not verified on production DB.  
3. Production AI credentials intentionally absent.  
4. External uptime/alerting destinations not configured.  
5. Korapay settlement batch + bank payout unverified.  
6. Current Railway PITR/backup attestation unverified for this snapshot.  
7. APP_VERSION stamp drift vs Git SHA on prod health (`31749a3…`).  
8. Hard retention purge execute path disabled (policy).  
9. Owner authorizations for pilot invites / traffic windows absent.

---

## 7. Security and financial integrity findings

| Finding | Severity | Status |
|---------|----------|--------|
| Cross-tenant / RBAC controls (prior M8) | P0 domain | Local historically accepted; no new breach found |
| Payment fulfilment idempotency | P0 | Mock IT PASS; live M14-A PASS |
| Ungoverned live AI risk (D-P0-006) | P0 | FIXED on rehearsal; **prod still pre-governor** |
| Settlement/payout attribution | P1 | **UNVERIFIED** (D-P1-017 / D-P1-003) |
| Log redaction helper | P2→P1 hygiene | Implemented locally; not proven wired into every log path |
| Public registration / emergencies | Control | Remain closed |

No credentials or customer financial payloads are reproduced in this report.

---

## 8. Korapay payout reconciliation status

| Layer | Status |
|-------|--------|
| Customer collection | **PASS** (M14-A) |
| Opero payment → purchase → entitlement | **PASS** (M14-A) |
| Merchant settlement batch | **UNVERIFIED** |
| Merchant bank payout | **UNVERIFIED** |
| Wallet balance as proof | **REJECTED** (explicitly not used) |

Owner-assisted procedure: `deploy/ops/runbooks/korapay-owner-assisted-reconciliation.md`.

---

## 9. Production AI rollout prerequisites

1. Owner auth to deploy API+worker ≥`69e0688` (governor).  
2. Owner auth to apply `m14b_ai_acceptance_budget` on production.  
3. Verify `APP_VERSION === RAILWAY_GIT_COMMIT_SHA` and `verify-ai-governor-runtime.mjs`.  
4. Keep `AI_PROVIDER=mock` until separate live-AI auth.  
5. If arming: acceptance mode, model allowlist, request/spend caps, kill-switch tested.  
6. Template: `deploy/ops/production-ai-rollout.template.env`.  
7. Rollback: mock provider + clear key + optional image rollback; preserve ledger rows.

**Production AI: NOT ENABLED.**

---

## 10. Monitoring activation prerequisites

1. Owner auth for monitor vendor / Railway probes.  
2. Owner auth for page/ticket destinations.  
3. Wire probes to `/api/v1/health`, `/ready`, `/ops/status` (token).  
4. Confirm redaction policy for any log shipping.  
5. Do not purchase services without authorization.

Templates: `deploy/ops/alert-rules.template.yaml`, `dashboard-spec.md`.

---

## 11. Restricted pilot acceptance scorecard

See `M15-06-RESTRICTED-PILOT-READINESS.md` §8.

**Overall: NO-GO to activate** (missing owner auths; settlement UNVERIFIED; prod AI governor not deployed if AI in scope; backup attestation UNVERIFIED).

Pilot scope if later authorized: invitation-only, 3–5 orgs, gated uploads/checkout, AI mock or separately governed, human diagnostic review, manual payment escalation.

---

## 12. Prioritized blocker register

| Priority | Blocker | Owner action |
|----------|---------|--------------|
| P0 | No written auth to invite customers / open traffic windows | Issue AUTHORIZE phrase + matrix |
| P0 | Prod AI governor not deployed (if AI in pilot) | Authorize deploy ≥`69e0688` or keep AI out of scope |
| P1 | Settlement batch + bank payout UNVERIFIED | Complete dashboard attestation |
| P1 | External monitoring not activated | Authorize probes + destinations |
| P1 | Prod AI migration / credentials path | Separate auth only when needed |
| P2 | PITR/backup current attestation | Confirm Railway backup settings |
| P2 | Hard purge / legal hold policy | Owner policy before execute path |
| P2 | Legal disclaimer counsel sign-off | Counsel review |
| P2 | APP_VERSION stamp hygiene on prod | Coordinated RC deploy |

---

## 13. Exact owner approvals required

1. `AUTHORIZE OPERO M15 MONITORING ACTIVATION` — vendor + destinations.  
2. `AUTHORIZE OPERO M15 KORAPAY SETTLEMENT ATTESTATION` — dashboard layers 2–3 for `opero_6c6ee737…` (and process for future charges).  
3. `AUTHORIZE OPERO PRODUCTION GOVERNOR DEPLOY` — API+worker ≥`69e0688` + migration (no AI arm implied).  
4. Separate `AUTHORIZE OPERO PRODUCTION LIVE AI` — only if enabling openai (caps + kill-switch).  
5. `AUTHORIZE OPERO M15 RESTRICTED PILOT` — cohort 3–5, flag matrix, windows, invite list.  
6. Any production env var change or deploy — separate authorization (existing standing rule).  
7. Hard purge / destructive recovery — separate policy auth.

---

## 14. Proposed M15 release and deployment sequence

**Do not execute without matching owner auths.**

1. Commit M15 helpers + docs (owner request).  
2. Deploy production API+worker governor RC (≥`69e0688` lineage) with emergencies still ON, registration OFF, AI mock.  
3. Apply `m14b` migration during that RC window.  
4. Activate monitoring probes to owner-approved destinations.  
5. Complete Korapay settlement/payout attestation.  
6. Optionally arm timed upload/checkout windows for allowlisted orgs only.  
7. Send invitations only after pilot AUTHORIZE.  
8. AI remains mock until separate live-AI AUTHORIZE.  
9. Daily checklist + rollback triggers per M15-06.

Rollback triggers: P0 financial/tenant/AI integrity event; webhook fulfilment failure spike; unexpected flag flip; support overload.

---

## 15. Recommendation

| Decision | Value |
|----------|-------|
| Local engineering readiness for ops program | **PARTIAL PASS** (foundations complete; full monorepo build/lint not exhaustive) |
| Restricted production pilot | **NO-GO** |
| Conditional path | **CONDITIONAL GO** only after blockers in §12 P0/P1 cleared and owner auths in §13 issued — **not claimed now** |

---

## Workstream document index

- `M15-01-MONITORING-AND-ALERTING.md`  
- `M15-02-KORAPAY-RECONCILIATION.md`  
- `M15-03-PRODUCTION-AI-SAFETY.md`  
- `M15-04-DATA-PROTECTION-AND-RECOVERY.md`  
- `M15-05-CUSTOMER-OPERATIONS.md`  
- `M15-06-RESTRICTED-PILOT-READINESS.md`  

---

**M15 LOCAL READINESS: PARTIAL**  
**PRODUCTION PILOT READINESS: NO-GO**

**STOP FOR OWNER REVIEW.**
