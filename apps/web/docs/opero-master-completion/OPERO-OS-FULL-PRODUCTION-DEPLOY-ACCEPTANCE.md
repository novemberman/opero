# Opero OS Full — Production Deploy Acceptance

**Date:** 2026-11-29T08:08Z  
**Authorization:** `AUTHORIZE OPERO OS FULL PRODUCTION DEPLOY` (`migrations=apply`, `services=api,worker,web`)  
**Verdict:** **PASS**  
**Release:** `c99a972d30006e197adc1641823931978b953b52`  
**Prior production (rollback):** `b164ab4c8b457438e694be35f9d060acbf0de4f7`

**STOP FOR OWNER REVIEW.**

---

## Report summary

| Field | Result |
|-------|--------|
| Overall | **PASS** |
| API tip | `0324c9f6-e01f-4d9d-a1d8-dad1bcde1a90` **SUCCESS** |
| Worker tip | `e2c59e0f-bb6d-479b-8e51-ffb2d20ecbf0` **SUCCESS** |
| Web tip | `63eda242-68bc-4e21-90df-b009f5ef5f85` **SUCCESS** |
| `APP_VERSION` | `c99a972d30006e197adc1641823931978b953b52` (api · worker · web) |
| Migration | **Applied** `20261129090000_opero_os_full` (20/20) |
| Guide V1 | **Preserved** — `NEXT_PUBLIC_GUIDE_V1=1` · inject `guideV1:true` |
| Live AI / Direct Debit | **OFF** (not authorized) |
| API health / ready | **ok** / **ready** |
| Worker | **ready** · `BillingWorkerModule` + lifecycle/reminder schedulers |

---

## Verification

| Check | Evidence |
|-------|----------|
| Tables | `os_alerts`, `os_inbox_items`, `os_entities`, `os_monitoring_pulses` present |
| AI review column | `ai_interpretation_versions.review_status` present |
| Unauth OS routes | approvals / inbox / entities / alerts → **401** |
| Worker boot | Subscription lifecycle sweep ran (0 candidates); renewal reminder sweep ran |
| Guide | `window.__OPERO_PUBLIC_ENV__` includes `guideV1:true` |

---

## Not enabled (separate authorizes)

- `AUTHORIZE OPERO PRODUCTION AI ENABLE` (`mode=commercial`)
- `AUTHORIZE OPERO OS DIRECT DEBIT ENABLE`

---

## Rollback

Redeploy prior SUCCESS tips / images for api · worker · web at `b164ab4…`. Migration is additive; leave new tables unless a separate rollback authorize is issued.

---

## STOP

Opero OS Full is live on production at `c99a972…`. No further production mutate without a new authorize.
