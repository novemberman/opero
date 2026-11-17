# M15-R2 — Production Observability Acceptance

**Date:** 2026-11-17  
**Verdict:** **BLOCKED** (awaiting owner authorization to deploy)  
**Required phrase (not received this turn):** `AUTHORIZE OPERO M15-R2 PRODUCTION OBSERVABILITY DEPLOYMENT`

**STOP FOR OWNER REVIEW.**  
Phases 1–2 completed. Phase 3 deploy **not executed**. No UptimeRobot activation. No feature-flag changes. No payments / live AI / customer traffic.

---

## 1. Result summary

| Phase | Result |
|-------|--------|
| 1 Release verification | **PASS** |
| 2 Production safety | **PASS** |
| 3 Deployment | **BLOCKED** — authorization phrase absent |
| 4 Post-deploy verification | **NOT RUN** (blocked) |
| 5 Rollback exercise | **READY** (references captured; not exercised) |
| **Overall** | **BLOCKED** |

---

## 2. Full release SHA

| Item | Value |
|------|-------|
| Release commit | `bab536e034e22582d788d91aaf4ff134e8c13759` |
| Subject | `feat(ops): ship M15-R1 production observability and reconciliation helpers` |
| Parent tip before commit | `27bb347c543f425c102e128075e63d7c77b9ff80` |

### Diff hygiene

**Included:** M15 ops monitoring, worker heartbeat, ClamAV ping, `/ops/status` extensions, settlement adapters, `deploy/ops/*`, M15 docs, defect register + ledger.

**Excluded (unrelated workspace dirt):** diagnostics comment/fixture edits, M13/M14 preflight doc edits, historical M11–M14 / phase-9 untracked docs, `scripts/m14b3*`, `apps/web/AGENTS.md`, Playwright `test-results`.

---

## 3. Image digests (local production builds)

| Image | Tag | Digest (manifest list / image ID) |
|-------|-----|-----------------------------------|
| API | `opero-api:m15-r2-bab536e` | `sha256:2b3718acc75aaac01ddf1c28c7e772e14a56f93b20614ab3947e1b32f608a7a1` |
| Worker | `opero-worker:m15-r2-bab536e` | `sha256:f7577b0e7524dc2d1afb838bbbe92172a356549c1f38a55636400c7bf363bafb` |

Built from `deploy/docker/Dockerfile.api` and `Dockerfile.worker` at release SHA. **Not pushed / not deployed.**

### Compiled monitoring modules present

| Artifact | API image | Worker image |
|----------|-----------|--------------|
| `packages/shared/dist/ops-monitoring.js` | present (`classifyWorkerHeartbeat`) | present |
| `apps/api/dist/health/ops.controller.js` | present (`oldestWaitingAgeSec`, `buildOpsAlertEvents`) | n/a |
| `apps/worker/dist/ops/ops-heartbeat.service.js` | n/a | present (`OpsHeartbeatService`, heartbeat Redis key) |
| `apps/worker/dist/ops/ops.module.js` + wired in `app.module.js` | n/a | present |
| `packages/object-storage/dist/clamav.scanner.js` (`ping`) | present | present |

### Migrations

**None required for M15-R2.** Release commit contains no Prisma migration files. Pre-existing pending local migrations (`m6_report_generate_entitlement`, `m14b_ai_acceptance_budget`) are **out of scope** and must not be applied under this gate.

---

## 4. Phase 1 test / build evidence

| Gate | Result |
|------|--------|
| `@opero/shared` ops-monitoring | **22/22 PASS** |
| `@opero/payments` settlement | **36/36 PASS** |
| `@opero/object-storage` clamav | **11/11 PASS** |
| `@opero/worker` ops-heartbeat | **63/63 PASS** |
| API health + ops controller | **3/3 PASS** |
| Typecheck shared/payments/object-storage/api/worker | **PASS** |
| Build `@opero/api` + `@opero/worker` | **PASS** |
| Docker API + worker images | **PASS** |

---

## 5. Current production runtime identity (pre-deploy baseline)

| Service | Deployment ID | Status | Image digest | Commit meta | `APP_VERSION` stamp |
|---------|---------------|--------|--------------|-------------|---------------------|
| `opero-prd-api` | `a3ee7293-e5dc-40b3-91c2-c310cffc6ae1` | SUCCESS | `sha256:67547a839abdb1841ec8f23e19a181b757d179c10f8ca9f3cbdb76def1080880` | `fe46e221…` | `31749a375ae5d7a89a66fc6dba05636988429ce3` |
| `opero-prd-worker` | `b4ba8813-102c-4655-93ce-d239b6512865` | SUCCESS | `sha256:3c7e991ea931231d6358db50ef1ff0a84faa93e8200f63e8b56f5972e25e34be` | `09037c7a…` | `31749a375ae5d7a89a66fc6dba05636988429ce3` |
| `opero-prd-web` | (unchanged; not in scope) | Online | — | — | same stamp on `/health` |

**Note:** Known stamp/image skew remains; M15-R2 deploy should set `APP_VERSION` to release SHA when authorized.

### Rollback references (ready)

| Target | Roll back to |
|--------|--------------|
| API | deployment `a3ee7293…` / digest `sha256:67547a83…` |
| Worker | deployment `b4ba8813…` / digest `sha256:3c7e991e…` |
| Method | Redeploy prior SUCCESS deployment / prior image; do not flip customer flags |

---

## 6. Phase 2 — Production safety (PASS)

| Check | Evidence | Result |
|-------|----------|--------|
| `EMERGENCY_DISABLE_UPLOADS=true` | Railway API var + `/ops/status`.emergency | **PASS** |
| `EMERGENCY_DISABLE_CHECKOUT=true` | Railway API var + `/ops/status`.emergency | **PASS** |
| `LIVE_PILOT_ENABLED=false` | Railway API var | **PASS** |
| Public registration disabled | `PUBLIC_REGISTRATION_ENABLED=false`; ops `pilot.publicRegistrationEnabled=false` | **PASS** |
| Production AI disabled | `AI_PROVIDER` / `OPENAI_*` **absent** on API+worker (defaults mock); AI queue depths 0 | **PASS** |
| Synthetic entitlement issuance disabled | `SYNTHETIC_ENTITLEMENT_ENABLED=false`; ops `issuanceOpen=false` | **PASS** |
| Pilot upload window closed | `PILOT_UPLOAD_ENABLED=false`; `windowOpen=false` | **PASS** |
| No live AI / payment job backlog | Bull queues documents/diagnostics/ai/reports all waiting/active/failed/delayed = 0 | **PASS** |
| Public health non-sensitive | `/api/v1/health` ok; version stamp only | **PASS** |
| `/ops/status` unauthorized without token | HTTP **401** | **PASS** |

---

## 7. Phase 4 verification plan (deferred until deploy)

After authorized deploy of API+worker images at `bab536e…`:

1. `GET /api/v1/health` + `/ready` → ok/ready; version = release SHA (once stamped).  
2. Authenticated `GET /api/v1/ops/status` → `worker.heartbeat` fresh; `clamav` not unavailable; queues include `oldestWaitingAgeSec`; `alerts` array present.  
3. Confirm unauthorized `/ops/status` still 401.  
4. Confirm public health/ready still lack host/port/secrets.  
5. Confirm emergencies / registration / synthetic / AI flags unchanged.  
6. Stale-worker / DLQ classifiers covered by unit tests; production scrape shows healthy baseline.  
7. No UptimeRobot Activate without separate auth.

**Current pre-deploy `/ops/status` lacks `worker`/`clamav`/`alerts` keys** — expected until this release is deployed.

---

## 8. Security and redaction

| Check | Result |
|-------|--------|
| Ops token required in production | **PASS** (401 without token) |
| Health/ready disclose no infra endpoints | **PASS** |
| ClamAV ping details sanitized in code | **PASS** (unit) |
| Shared `redactSensitive` on ops payload | **PASS** (unit + controller) |
| Worker pino redact paths | **PASS** (in release) |

---

## 9. Remaining operational gates

1. Owner issues `AUTHORIZE OPERO M15-R2 PRODUCTION OBSERVABILITY DEPLOYMENT`.  
2. Deploy API + worker only (`bab536e…` / digests above); stamp `APP_VERSION`.  
3. Complete Phase 4 verification; update this doc to PASS/FAIL.  
4. Separate: `AUTHORIZE OPERO M15 MONITORING ACTIVATION` for UptimeRobot.  
5. Separate: Korapay settlement/payout attestation.  
6. Separate: pilot invites / traffic windows / live AI.

---

## 10. Authorization decision

| Decision | Value |
|----------|-------|
| Deploy now? | **NO** |
| Reason | Required authorization phrase not present in this instruction |
| Next owner action | Reply with `AUTHORIZE OPERO M15-R2 PRODUCTION OBSERVABILITY DEPLOYMENT` to proceed with Phase 3–4 |

---

**M15-R2 OVERALL: BLOCKED**  
**Phases 1–2: PASS · Phase 3+: WAITING**

**STOP FOR OWNER REVIEW.**
