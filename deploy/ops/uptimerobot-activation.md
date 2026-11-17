# UptimeRobot activation readiness (M15-R1)

**Status:** READY TO ACTIVATE (owner authorization required)  
**Do not create or Activate monitors without owner phrase:** `AUTHORIZE OPERO M15 MONITORING ACTIVATION`

---

## 1. Inventory (read-only / historical A9)

| Item | Evidence |
|------|----------|
| Free-tier submissions (A9) | HTTP 200 accepted for API + web health URLs |
| Alert contacts submitted | `operations@opero.coworkxspace.com`, `operations2@opero.coworkxspace.com` |
| Owner Activate clicks | **NOT CONFIRMED** (still pending) |
| Inbox delivery proof | **NOT CONFIRMED** |
| Paid pager / SMS | **NOT USED** / not purchased |

Historical monitor targets (A9):

| Monitor | URL | Type |
|---------|-----|------|
| Prod API health | `https://opero-prd-api-production.up.railway.app/api/v1/health` | HTTP(S) |
| Prod web health | `https://opero-prd-web-production.up.railway.app/health` | HTTP(S) |

---

## 2. Exact monitor configuration (proposed)

| # | Name | URL | Interval | Alert when | Keyword / expect |
|---|------|-----|----------|------------|------------------|
| 1 | opero-prd-api-health | `…/api/v1/health` | 5 min (free) | non-2xx or body missing `"status":"ok"` | JSON status ok |
| 2 | opero-prd-api-ready | `…/api/v1/ready` | 5 min | non-2xx or not ready | JSON status ready |
| 3 | opero-prd-web-health | `…/health` | 5 min | non-2xx or body missing `"status":"ok"` | JSON status ok |

**Optional (token-gated; do not put token in public monitor without owner auth):**

| # | Name | URL | Header | Note |
|---|------|-----|--------|------|
| 4 | opero-prd-ops-status | `…/api/v1/ops/status` | `X-Ops-Token: ${OPS_STATUS_TOKEN}` | Surfaces worker heartbeat, ClamAV, queues; keep secret |

### Expected healthy bodies (no secrets)

- API `/health`: `{ "status":"ok", "service":"api", "timestamp":"…", "version":"…" }`
- API `/ready`: `{ "status":"ready", …, "checks":{ "database":"ok", "redis":"ok", "storage":"ok" } }`
- Web `/health`: `{ "status":"ok", "service":"web", … }`

Health/ready must **not** disclose Redis hosts, DB URLs, ClamAV hosts, keys, or customer data (verified read-only 2026-11-17).

---

## 3. Escalation procedure

| Sev | Trigger | Action |
|-----|---------|--------|
| P1 | API health or ready fail ≥2 consecutive | Page owner contact; check Railway API/Postgres/Redis; do not flip emergency flags without auth |
| P1 | Web health fail ≥2 consecutive | Page owner; check web service / edge |
| P2 | Intermittent single fail | Ticket / digest; re-check |
| P0 | Combined with payment/AI integrity events | Follow `deploy/ops/runbooks/incident-response.md` |

Contacts (owner-approved only): operations@ / operations2@ (Activate pending).

---

## 4. Controlled alert-delivery test (owner-authorized)

1. Owner issues `AUTHORIZE OPERO M15 MONITORING ACTIVATION` (or exact program phrase).  
2. Owner clicks UptimeRobot **Activate** in both inbox threads (or recreates monitors if expired).  
3. Confirm at least one **UP** notification or dashboard green for API+web.  
4. Optional: pause monitor 1 cycle → confirm **DOWN** email → resume → confirm **UP** recovery email.  
5. Record timestamps in M15 ledger; do not leave intentional DOWN state.  
6. Do **not** purchase paid SMS/phone without separate auth.

---

## 5. Activation requirements checklist

- [ ] Owner authorization phrase issued  
- [ ] Activate emails confirmed for both contacts  
- [ ] Monitors 1–3 live and green  
- [ ] Optional monitor 4 only if `OPS_STATUS_TOKEN` handling approved  
- [ ] Escalation contacts documented  
- [ ] Controlled delivery test completed  
- [ ] No paid add-ons without auth  

**Until complete: PRODUCTION ALERT ACTIVATION = NO-GO.**
