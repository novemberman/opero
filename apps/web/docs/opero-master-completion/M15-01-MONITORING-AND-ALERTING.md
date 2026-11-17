# M15-01 — Monitoring & Alerting

**Date:** 2026-11-17  
**Workspace SHA (at write):** see master report  
**Status:** **PARTIAL** (local taxonomy + templates + unit tests PASS; external monitors NOT activated)

**STOP FOR OWNER REVIEW.**

---

## Objective

Ensure operational failures are detectable, actionable, and escalated — without purchasing monitors or changing production alert destinations.

## Production baseline (read-only)

| Probe | Result |
|-------|--------|
| `GET /api/v1/health` (Railway prod API) | **ok** · version stamp `31749a375ae5d7a89a66fc6dba05636988429ce3` |
| `GET /api/v1/ready` | **ready** · database/redis/storage **ok** |
| External uptime vendor | **NOT CONFIGURED** (by design until owner auth) |
| Production alert destinations | **UNCHANGED / NOT WIRED** |

Emergency switches and registration remain closed for commercial traffic per M14 posture (uploads/checkout emergencies ON = disabled; public registration off; live pilot off; prod AI off). Exact env values require ops-token snapshot; do not mutate.

## Implemented locally

| Artifact | Path | Evidence |
|----------|------|----------|
| Severity taxonomy P0–P3 + domain defaults | `packages/shared/src/ops-monitoring.ts` | Unit tests |
| Alert rules catalog + routes | same + `deploy/ops/alert-rules.template.yaml` | Tests + template |
| Deduplication | `AlertDeduper` | Test: window suppress/re-emit |
| Safe log redaction | `redactSensitive` | Test: bearer / sk_live / nested keys |
| Queue backlog classifier | `classifyQueueBacklog` | Test thresholds |
| Ops snapshot API | `apps/api/src/health/ops.controller.ts` | Existing: queues, emergency, pilot gates |
| Health/ready | `health.controller.ts` | Prod probe PASS |
| Dashboard spec | `deploy/ops/dashboard-spec.md` | Spec only |
| Incident runbook | `deploy/ops/runbooks/incident-response.md` | Spec only |

## Severity definitions (locked)

| Sev | Scope |
|-----|--------|
| **P0** | Financial integrity, cross-tenant exposure, unauthorized payment, ungoverned AI, emergency/privilege anomalies |
| **P1** | Core service outage, failed fulfilment, widespread processing failure, DB/Redis/storage/ClamAV down |
| **P2** | Degraded performance, elevated error rate, delayed processing / queue backlog |
| **P3** | Non-critical operational warnings |

## Signal coverage audit

| Signal | Detectability today | Gap |
|--------|---------------------|-----|
| API uptime / readiness | `/health`, `/ready` | External probe not activated |
| Web availability | Manual / future probe | Template only |
| Worker heartbeat | Indirect via queue consumption | No dedicated heartbeat metric export |
| Queue backlog / failed jobs | `/ops/status` depths | Oldest-job age not yet in ops payload |
| DB / storage | `/ready` checks | — |
| ClamAV | Worker job failures (fail-closed scan) | **No** ClamAV field on `/health` `/ready` `/ops/status` |
| Upload / diagnostic / AI failures | Queue failed counts + audits | Rate dashboards not provisioned; no `QueueEvents` failure observer |
| AI budget exhaustion | Governor + ledger (rehearsal) | Prod AI off; migration may be absent on prod |
| Korapay webhook / fulfilment | `payment_events` + fulfillment service | Alert routing not wired |
| Auth / privilege anomalies | Audit log | No automated spike detector |
| Emergency switch status | `/ops/status`.emergency | Change-detection alerting not wired |
| Worker heartbeat | Infer from Railway process + queue activity | Example `heartbeat` job only — not a prod ops heartbeat |
| External uptime | Historical UptimeRobot free submit | **Activate owner-pending** (do not purchase without auth) |
| Metrics export | — | No Prometheus/OTel `/metrics` in-app |

## Tests (mock / local)

```
pnpm --filter @opero/shared test
→ ops-monitoring.test.ts PASS (redaction, dedupe, severity, backlog)
```

No production alerts were fired. No external monitors purchased.

## Owner approvals required

1. Authorize external monitor vendor + probe URLs.  
2. Authorize alert destination contacts (page/ticket).  
3. Optionally extend `/ops/status` with oldest-job age + ClamAV probe; promote worker heartbeat beyond example queue (engineering follow-up).  
4. Authorize UptimeRobot (or equivalent) **Activate** on API `/health`+`/ready` and web `/health` — no paid pager without auth.  
5. Authorize any production env for `OPS_STATUS_TOKEN` rotation if needed.

## Verdict

**LOCAL MONITORING FOUNDATION: PASS**  
**PRODUCTION ALERT ACTIVATION: NO-GO** until owner authorizes destinations and probes.
