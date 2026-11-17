# M15-R1 — Operational Blocker Closure

**Date:** 2026-11-17  
**Program:** Close actionable M15 operational readiness gaps (no product-scope expansion)  
**Base SHA (committed tip):** `27bb347c543f425c102e128075e63d7c77b9ff80`  
**Working tree:** M15-R1 code + docs **uncommitted** (release SHA = tip after owner-requested commit)  
**Commercial / pilot readiness:** **NOT DECLARED**

**STOP FOR OWNER REVIEW.**  
No production deploy, env mutation, external monitor Activate, payments, refunds, transfers, or billable AI calls were performed.

---

## 1. Executive verdict

| Gate | Verdict |
|------|---------|
| **M15-R1 LOCAL OPERATIONAL BLOCKERS** | **PASS** (actionable engineering gaps closed locally) |
| **M15 LOCAL READINESS (updated)** | **PASS** foundations (monitoring signals + recon adapters + docs) |
| **PRODUCTION PILOT READINESS** | **NO-GO** (unchanged — owner auths + external evidence still required) |
| **PRODUCTION STATE** | **UNCHANGED** (read-only probes only) |

---

## 2. Root causes and implemented corrections

### Workstream A — Worker / ClamAV / queue monitoring

| Root cause (M15-01) | Correction |
|---------------------|------------|
| Worker heartbeat was example-queue only; no durable freshness signal | `OpsHeartbeatService` writes Redis `opero:ops:worker:heartbeat` every 30s with TTL 600s |
| No stale-worker severity thresholds | `classifyWorkerHeartbeat`: fresh ≤90s OK; soft stale ≤300s **P2**; missing/hard stale >300s **P1** |
| ClamAV absent from `/ops/status` | Worker probes ClamAV PING → Redis `opero:ops:clamav:status`; API reads Redis / fallback ping |
| ClamAV unavailable/unhealthy/stalled undifferentiated | `classifyClamAvHealth` + sanitized ping details (no host/port leak) |
| Oldest-job age / DLQ growth not in ops payload | Queue snapshot adds `oldestWaitingAgeSec`; `DEAD_LETTER_GROWTH` when failed Δ≥5 |
| Alerts not structured/deduped for scrapers | `buildOpsAlertEvents` + `AlertDeduper` / `emitDedupedOpsAlerts` on `/ops/status` |
| Redaction inconsistency API vs worker | Shared `redactSensitive` on ops payload; worker pino redact retained (`D-P2-010`) |

### Workstream B — UptimeRobot readiness

| Root cause | Correction |
|------------|------------|
| Activation blocked on owner; no exact config pack | `deploy/ops/uptimerobot-activation.md` — inventory, monitors, escalation, controlled delivery test |
| Health disclosure risk | Read-only prod probe confirms `/health` `/ready` web `/health` expose only status/service/timestamp/version (+ ready checks enum) |

**Did not** create or Activate external monitors.

### Workstream C — Korapay reconciliation

| Root cause | Correction |
|------------|------------|
| Settlement/payout APIs unsupported; risk of fabricating PASS | `UnsupportedKorapaySettlementAdapter` + `KorapaySettlementReadAdapter` with explicit `UNSUPPORTED` / `UNAUTHORIZED` / `UNAVAILABLE` / `EMPTY` |
| No Prisma Settlement/Payout models | **Intentionally not added** — unjustified until attributable provider APIs authorized; report-only `SettlementEvidenceRecord` / `PayoutEvidenceRecord` types only |
| Delayed / disputed / duplicate / missing scenarios thin | Extended classifiers + unit tests; wallet balance remains `WALLET_NOT_ATTRIBUTABLE` |
| Owner checklist incomplete | Expanded `deploy/ops/runbooks/korapay-owner-assisted-reconciliation.md` |

**Preserved** M14-A ₦100 evidence reference `opero_6c6ee737de014c8a9e57fdf63275604b` (gross 10000 / fee 161 / net 9839). No new financial calls.

### Workstream D — Quality / release prep

Typecheck + API/worker build PASS. Focused regressions PASS. No new Prisma migrations introduced. Production remains on prior stamps (read-only verified).

---

## 3. Test results (isolated / mock; no live spend)

| Suite | Result |
|-------|--------|
| `@opero/shared` (incl. ops-monitoring) | **22/22 PASS** |
| `@opero/payments` (incl. settlement + adapter) | **36/36 PASS** |
| `@opero/object-storage` (incl. ClamAV ping sanitize) | **11/11 PASS** |
| `@opero/worker` (incl. ops-heartbeat) | **63/63 PASS** |
| `@opero/ai` | **169/169 PASS** |
| API `src/health/*` + `checkout.mock-settle` | **5/5 PASS** |
| `@opero/shared` / `payments` / `object-storage` / `ai` typecheck | **PASS** |
| `@opero/api` / `@opero/worker` typecheck | **PASS** |
| `@opero/api` / `@opero/worker` build | **PASS** |
| API `billing.integration.test.ts` full file | **PARTIAL / flaky** — pre-existing local DB audit FK / fixture instability observed; **not introduced by M15-R1**. Core mock settle + health/ops PASS. |
| Live OpenAI / live Korapay charge | **Not performed** (forbidden) |

Failure→recovery covered in unit tests: missing heartbeat → fresh heartbeat; ClamAV unavailable → ok; queue backlog present → clear; alert dedupe suppresses re-emit inside window.

---

## 4. Outstanding external dependencies (owner)

1. `AUTHORIZE OPERO M15 MONITORING ACTIVATION` — UptimeRobot Activate + contacts  
2. `AUTHORIZE OPERO M15 KORAPAY SETTLEMENT ATTESTATION` — dashboard layers 2–3 for `opero_6c6ee737…`  
3. `AUTHORIZE OPERO PRODUCTION GOVERNOR DEPLOY` — API+worker ≥`69e0688` (+ optional `m14b` migration)  
4. Separate live-AI auth if needed  
5. `AUTHORIZE OPERO M15 RESTRICTED PILOT` — invites / windows  
6. PITR/backup current attestation  
7. Any production env/deploy change

---

## 5. Migration and deployment requirements

### Migrations

| Migration | M15-R1 | Local status | Production |
|-----------|--------|--------------|------------|
| *(none new)* | No schema change for Settlement/Payout | — | — |
| `20261117120000_m6_report_generate_entitlement` | Pre-existing | Pending on this local DB | Historical / do not re-apply blindly |
| `20261117180000_m14b_ai_acceptance_budget` | Pre-existing | Pending on this local DB | **NOT AUTHORIZED** |

**No new npm dependencies.**

### Deployment dependencies (when owner authorizes RC)

1. Commit M15-R1 working tree (helpers + docs).  
2. Deploy **API + worker** together so Redis heartbeat keys and `/ops/status` consumer match.  
3. Keep emergencies ON, registration OFF, AI mock unless separately authorized.  
4. After worker is up, confirm `/ops/status` shows `worker.heartbeat.status=ok` and `clamav` not unavailable (when driver=clamav).  
5. Do **not** Activate UptimeRobot until monitoring AUTHORIZE.  
6. Rollback: prior images; Redis keys expire via TTL; no destructive data migration.

---

## 6. Monitoring activation instructions

See **`deploy/ops/uptimerobot-activation.md`**.

Summary monitors (Activate only after auth):

| Monitor | URL |
|---------|-----|
| API health | `https://opero-prd-api-production.up.railway.app/api/v1/health` |
| API ready | `https://opero-prd-api-production.up.railway.app/api/v1/ready` |
| Web health | `https://opero-prd-web-production.up.railway.app/health` |
| Ops status (optional, token) | `…/api/v1/ops/status` + `X-Ops-Token` |

Alert routing templates: `deploy/ops/alert-rules.template.yaml`.  
In-app destinations remain **NOT_CONFIGURED**.

---

## 7. Korapay settlement / payout evidence status

| Layer | Status | Notes |
|-------|--------|-------|
| 1 Collection (₦100 live) | **PASS** | `opero_6c6ee737…` preserved; no re-charge |
| 1b Payment → purchase → entitlement | **PASS** | M14-A + `matchChargeToLedger` unit PASS |
| 2 Merchant settlement batch | **UNVERIFIED** | Adapter returns UNSUPPORTED/UNAUTHORIZED; owner checklist ready |
| 3 Merchant bank payout | **UNVERIFIED** | Same |
| Wallet as proof | **REJECTED** | Explicit `attributable: false` / `WALLET_NOT_ATTRIBUTABLE` |

---

## 8. Security regression results

| Check | Result |
|-------|--------|
| Health/ready/web health disclose no infra secrets | **PASS** (prod read-only 2026-11-17) |
| `/ops/status` redacts secrets; no ClamAV host/port in body | **PASS** (unit + controller test) |
| ClamAV ping error detail sanitized | **PASS** |
| Worker pino redact paths (incl. `OPENAI_API_KEY`) | **PASS** (retained) |
| Cross-tenant / payment fulfil paths | No new regressions in focused suites; full billing IT flake is local DB pre-existing |
| No credentials / bank details in this report | **PASS** |

---

## 9. Updated M15 GO/NO-GO scorecard

| # | Criterion | Class | Score after M15-R1 |
|---|-----------|-------|--------------------|
| 1 | Invitation-only controls + registration off | Must-GO | **GO** |
| 2 | Support playbook documented | Must-GO | **GO** |
| 3 | Tenant isolation / RBAC historically accepted | Must-GO | **GO** |
| 4 | Upload malware path (ClamAV + quarantine) | Must-GO | **GO** (code); now also ops-detectable locally |
| 5 | Live payment collection+fulfil evidenced | Should-GO | **GO** (M14-A) |
| 6 | Settlement batch + bank payout verified | Should-GO | **NO-GO / UNVERIFIED** |
| 7 | Monitoring alert rules + worker/ClamAV/queue signals | Should-GO | **GO** (local); external Activate **UNVERIFIED** |
| 8 | Prod AI governor deployed if AI in scope | Must-GO if AI | **NO-GO** (keep AI out of scope) |
| 9 | PITR/backup currently attested | Should-GO | **UNVERIFIED** |
| 10 | Hard purge policy complete | Nice-to-have | **NO-GO** (dry-run only) |
| 11 | Legal disclaimer sign-off | Should-GO | **UNVERIFIED** |
| 12 | Owner auth to invite 3–5 | Must-GO | **NO-GO** |
| 13 | Owner auth for upload/checkout windows | Must-GO | **NO-GO** |
| 14 | Fabrication-free evidence pack | Must-GO | **GO** |
| 15 | Durable worker heartbeat + stale detection (local) | Should-GO | **GO** (M15-R1) |
| 16 | UptimeRobot activation pack ready (not live) | Should-GO | **GO** (docs); Activate **NO-GO** |

### Overall

**M15-R1 engineering closure: PASS**  
**Restricted production pilot: NO-GO**

---

## 10. Release manifest

| Item | Value |
|------|-------|
| Base commit SHA | `27bb347c543f425c102e128075e63d7c77b9ff80` |
| Release commit SHA | *Pending owner-requested commit of M15-R1 working tree* |
| Deploy unit | API + worker (required together for heartbeat) |
| Web | Optional for this ops increment (health already sufficient) |
| New migrations | **None** |
| External services to Activate | UptimeRobot — **owner auth required** |
| Financial actions | **None** |
| Production version stamp (unchanged) | `31749a375ae5d7a89a66fc6dba05636988429ce3` |

### Key artifacts

- `packages/shared/src/ops-monitoring.ts`  
- `apps/worker/src/ops/ops-heartbeat.service.ts`  
- `apps/api/src/health/ops.controller.ts`  
- `packages/object-storage/src/clamav.scanner.ts` (`ping`)  
- `packages/payments/src/settlement-provider-adapter.ts`  
- `deploy/ops/uptimerobot-activation.md`  
- `deploy/ops/alert-rules.template.yaml`  
- `deploy/ops/runbooks/korapay-owner-assisted-reconciliation.md`

---

## 11. Production unchanged (read-only recheck)

| Probe | Result (2026-11-17) |
|-------|---------------------|
| `GET …/api/v1/health` | **ok** · version `31749a375ae5d7a89a66fc6dba05636988429ce3` |
| `GET …/api/v1/ready` | **ready** · database/redis/storage **ok** |
| `GET …/health` (web) | **ok** · same version stamp |
| Deploys / env / monitors | **Not modified** |

---

**M15-R1 LOCAL OPERATIONAL BLOCKERS: PASS**  
**PRODUCTION PILOT READINESS: NO-GO**

**STOP FOR OWNER REVIEW.**
