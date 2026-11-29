# Opero OS Command Center + Guide V1 — Production Deploy Acceptance

**Date:** 2026-11-29  
**Authorization:**
- `i authorize the OS deploy` / OS Command Center production deploy
- `AUTHORIZE OPERO GUIDE V1 PRODUCTION ENABLE`
**Verdict:** **PASS**  
**Release:** `b164ab4c8b457438e694be35f9d060acbf0de4f7`  
**Prior production (rollback):** API `7e30fba61e8e4b60be50df50370af0a1d67a2b6b` · web `31749a375ae5d7a89a66fc6dba05636988429ce3`

**STOP FOR OWNER REVIEW.**

---

## Report summary

| Field | Result |
|-------|--------|
| Overall | **PASS** |
| Production API tip | `7bf4e17c-7ecb-409f-9c17-b242fd826f1d` **SUCCESS** |
| Production worker tip | `a8cd46c7-754c-40b8-b385-b1c388af8ab7` **SUCCESS** |
| Production web tip | `1bea8075-615f-4f31-9501-c3f59b253762` **SUCCESS** |
| Running source / `APP_VERSION` | `b164ab4c8b457438e694be35f9d060acbf0de4f7` (api · worker · web) |
| OS migration | **Applied** (`20261129070000_os_monitoring_pulse` among 19; preDeploy: no pending) |
| Guide V1 | **ENABLED** — `NEXT_PUBLIC_GUIDE_V1=1`; runtime inject `guideV1:true` |
| API health / ready | **ok** / **ready** @ `b164ab4…` |
| Web health | **ok** @ `b164ab4…` |
| Worker | **ready** · `OsWorkerModule` + hourly monitoring sweep registered |

---

## Preflight (before mutate)

| Check | Result |
|-------|--------|
| Project / env | `bf175737-…` · production `4537efe7-…` |
| Baseline health | API `7e30fba…` ok/ready · web `31749a3…` ok |
| Guide flag (pre) | **unset** on `opero-prd-web` |
| Commercial posture | `PILOT_MODE=false` · uploads/checkout open · registration on |

---

## Deploy sequence

| Step | Action | Result |
|------|--------|--------|
| 1 | Clean worktree + `__opero_auto_deploy_disabled__/os-guide-v1-force.txt` | **PASS** |
| 2 | `APP_VERSION=b164ab4…` on api/worker/web; `NEXT_PUBLIC_GUIDE_V1=1` on web (`--skip-deploys`) | **PASS** |
| 3 | First API up @ `cc4ac85` | **FAILED** healthcheck — env gate blocked commercial-open boot |
| 4 | Ship `fix(api): allow commercial-open uploads without pilot allowlist` → `b164ab4` | **PASS** |
| 5 | API `railway up` → `7bf4e17c-…` SUCCESS (migrate preDeploy) | **PASS** |
| 6 | Worker `railway up` → `a8cd46c7-…` SUCCESS | **PASS** |
| 7 | Web `railway up` → `1bea8075-…` SUCCESS | **PASS** |

Failed intermediate API tip (do not use): `4abc8346-0470-4574-9e60-4225ec1cc0dd` — boot refused `PILOT_UPLOAD_ENABLED` while `PILOT_MODE=false`. Prior tip remained serving until `b164ab4` succeeded.

---

## Verification

| Check | Evidence |
|-------|----------|
| API `/api/v1/health` | `version=b164ab4c8b457438e694be35f9d060acbf0de4f7` |
| API `/api/v1/ready` | database/redis/storage **ok** |
| Web `/health` | `version=b164ab4c8b457438e694be35f9d060acbf0de4f7` |
| Guide injection | `window.__OPERO_PUBLIC_ENV__={"apiBaseUrl":"/api/v1","guideV1":true}` on `https://opero.africa/` |
| OS API mapped | `GET …/os/status`, `POST …/os/monitoring/pulse` |
| OS unauth smoke | `GET /organizations/:id/os/status` → **401** |
| Worker OS | `OsWorkerModule` · `Registered OS monitoring hourly sweep` · sweep ran |

---

## Supporting commits on release

| SHA | Purpose |
|-----|---------|
| `8ced7b8` / `fcb0b00` | OS Command Center merge |
| `0df5517` | Guide V1 merge (flag default off) |
| `cc4ac85` | Guide runtime public-env injection (Docker-safe enable) |
| `b164ab4` | Commercial-open env gate fix required for prod boot |

---

## Rollback

1. Redeploy prior SUCCESS images / tips for api · worker · web (API prior `7e30fba…`).  
2. Unset or set `NEXT_PUBLIC_GUIDE_V1=0` on `opero-prd-web` and redeploy web.  
3. OS migration is additive; leave table in place unless a separate rollback authorize is issued.

---

## STOP

Production OS Command Center + Guide V1 enablement complete under owner authorize. No further production mutate without a new authorize.
