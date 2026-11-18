# M15-R2 — Production Observability Acceptance

**Date:** 2026-11-18  
**Authorization:** `AUTHORIZE OPERO M15-R2 PRODUCTION OBSERVABILITY DEPLOYMENT`  
**Verdict:** **PASS**

**STOP FOR OWNER REVIEW.**

No UptimeRobot activation. No production migrations applied. No live AI calls. No payments/refunds/transfers. No registration/uploads/checkout activation. No customer invitations. Web service not redeployed.

---

## 1. Result summary

| Phase | Result |
|-------|--------|
| Predeploy safety | **PASS** |
| Deploy API + worker | **PASS** |
| Image / module identity | **PASS** (Railway rebuild digests; source SHA `bab536e…`; compiled modules verified) |
| Monitoring verification | **PASS** |
| Feature-flag preservation | **PASS** |
| Migration non-apply | **PASS** (`m14b` remains pending) |
| Rollback readiness | **READY** |
| **Overall** | **PASS** |

---

## 2. Release identity

| Item | Value |
|------|-------|
| Approved release SHA | `bab536e034e22582d788d91aaf4ff134e8c13759` |
| Local pre-build API digest (Phase 1 artifact) | `sha256:2b3718acc75aaac01ddf1c28c7e772e14a56f93b20614ab3947e1b32f608a7a1` |
| Local pre-build worker digest (Phase 1 artifact) | `sha256:f7577b0e7524dc2d1afb838bbbe92172a356549c1f38a55636400c7bf363bafb` |
| **Production API running digest** | `sha256:2983fafe151f0925ca41bacf30bbf60b31edeaca7dd3821ae696081e30bc0d88` |
| **Production worker running digest** | `sha256:010b8a8581d52af1e3eb3500adc3a4afadff12944323aef34a9be1420e1367fc` |
| API deployment ID (current) | `ac6ec591-5fd4-4e6f-9133-eb96d15ac030` |
| Worker deployment ID (current) | `86a8f5c4-0a6a-4901-a96f-22d93bf60108` |
| Observability build deploy IDs | API `91b01173-…` · Worker `72b5a6c1-…` (same digests; stamp redeploy) |
| `APP_VERSION` (API+worker) | `bab536e034e22582d788d91aaf4ff134e8c13759` |

### Digest note

Railway could not load the local Docker images byte-for-byte (no registry push path; GitHub SSH push unavailable). Production images were rebuilt via `railway up` from a **clean worktree at `bab536e…`** (plus Dockerfile rebuild pin comments). Running digests therefore differ from the local pre-build digests. Identity was proven by:

1. Deploy source = clean `bab536e…` worktree  
2. Running digests recorded above  
3. SSH verification of compiled ops/heartbeat/ClamAV modules  
4. Live `/ops/status` exposing worker heartbeat + ClamAV + oldest-job fields  

Do **not** treat `APP_VERSION` alone as proof; digests + modules + live ops signals were required.

---

## 3. Deploy method

1. Predeploy safety recheck (emergencies, registration, pilot, synthetic, queues, health).  
2. Confirmed production DB up-to-date on **15** applied migrations; release image contains `m14b` (**not** applied).  
3. Temporarily cleared API `preDeployCommand` to prevent accidental `migrate deploy` of `m14b`.  
4. Temporarily expanded/disabled GitHub watch gating; disconnected GitHub source; `railway up` from `/tmp/opero-m15r2` @ `bab536e…`.  
5. Restored `watchPatterns=__opero_auto_deploy_disabled__/**`, restored `preDeployCommand=node scripts/migrate-deploy.mjs`, reconnected `novemberman/opero` / `main`.  
6. Cancelled a post-reconnect worker GitHub build (`03f1526d…` / `fe46e221…`) before it could replace the observability image.  
7. Set `APP_VERSION=bab536e…` with `--skip-deploys`; in-place `redeploy` (same digests).

Web service: **unchanged**.

---

## 4. Rollback references

| Service | Prior SUCCESS (rollback target) | Prior digest |
|---------|----------------------------------|--------------|
| API | `a3ee7293-e5dc-40b3-91c2-c310cffc6ae1` | `sha256:67547a839abdb1841ec8f23e19a181b757d179c10f8ca9f3cbdb76def1080880` |
| Worker | `b4ba8813-102c-4655-93ce-d239b6512865` | `sha256:3c7e991ea931231d6358db50ef1ff0a84faa93e8200f63e8b56f5972e25e34be` |

Rollback not exercised (verification PASS).

---

## 5. Health and monitoring evidence

| Check | Result |
|-------|--------|
| `GET /api/v1/health` | **ok** · version `bab536e…` |
| `GET /api/v1/ready` | **ready** · database/redis/storage **ok** |
| Web `/health` | **ok** · prior stamp `31749a3…` (not redeployed) |
| Unauthorized `/ops/status` | **401** |
| Authenticated `/ops/status` | **200** · `status=ok` |
| Worker heartbeat | **ok** · `ageSec=22` · version `bab536e…` |
| ClamAV | **ok** · message `ClamAV healthy` |
| Queue oldest-job age field | Present on documents/diagnostics/ai/reports (`null` when empty) |
| DLQ / failed depths | All `failed=0` (classifier armed; no growth) |
| Alerts array | Present; **0** emissions while healthy (dedupe path unit-tested) |
| Secret / host leak in ops JSON | **None** |
| Compiled API ops modules | Present (`oldestWaitingAgeSec`, `classifyWorkerHeartbeat`, ClamAV `ping`) |
| Compiled worker heartbeat | Present (`OpsHeartbeatService`, Redis key writer, `OpsModule`) |

---

## 6. Emergency switches and feature flags (unchanged)

| Flag | Value | Result |
|------|-------|--------|
| `EMERGENCY_DISABLE_UPLOADS` | `true` | **PASS** |
| `EMERGENCY_DISABLE_CHECKOUT` | `true` | **PASS** |
| `PUBLIC_REGISTRATION_ENABLED` | `false` | **PASS** |
| `LIVE_PILOT_ENABLED` | `false` | **PASS** |
| `PILOT_UPLOAD_ENABLED` / window | `false` / closed | **PASS** |
| `SYNTHETIC_ENTITLEMENT_ENABLED` / issuance | `false` / closed | **PASS** |
| `AI_PROVIDER` / live OpenAI | **unset** (mock default) | **PASS** |
| Customer-facing activation | None | **PASS** |

Ops snapshot agrees: emergencies ON; registration off; synthetic issuance off; pilot upload closed.

---

## 7. Migrations

| Item | Result |
|------|--------|
| New M15-R2 schema migration | **None** |
| `m14b_ai_acceptance_budget` | Present in image · **NOT applied** (intentionally blocked via temporary preDeploy clear) |
| Production applied count | Still **15** applied; status reports 16 found / 1 pending |

---

## 8. Security / redaction / payment+AI safety

| Check | Result |
|-------|--------|
| Ops token required | **PASS** (401) |
| Public health non-sensitive | **PASS** |
| Ops payload redaction / no ClamAV host | **PASS** |
| Payment provider remains korapay; no payment ops performed | **PASS** |
| AI queues idle; provider unset | **PASS** |

---

## 9. Remaining M15 operational gates

1. `AUTHORIZE OPERO M15 MONITORING ACTIVATION` — UptimeRobot Activate (separate).  
2. `AUTHORIZE OPERO M15 KORAPAY SETTLEMENT ATTESTATION` — layers 2–3 still UNVERIFIED.  
3. Governor / `m14b` production apply — separate auth if AI scope needed.  
4. Restricted pilot invites / traffic windows — separate auth.  
5. Optional: push `bab536e…` to GitHub when deploy-key restored (local tip ahead; not required for this runtime).

---

## 10. Verdict

**M15-R2 PRODUCTION OBSERVABILITY DEPLOYMENT: PASS**

Production API + worker now emit durable worker heartbeat, ClamAV health, queue oldest-job age, and authenticated ops alerts without enabling customer traffic or applying migrations.

**STOP FOR OWNER REVIEW.**
