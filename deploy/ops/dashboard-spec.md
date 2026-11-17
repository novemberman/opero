# Opero M15 — Operational dashboard specification

**Status:** Spec only — no external dashboard provisioned.  
**Date:** 2026-11-17

## Panels (recommended)

| Panel | Source | Cadence | Alert link |
|-------|--------|---------|------------|
| API health/ready | `GET /api/v1/health`, `/ready` | 60s | P1 api_uptime |
| Web availability | Web origin HTTP status | 60s | P1 web_availability |
| Ops snapshot | `GET /api/v1/ops/status` (token) | 120s | P1 when degraded |
| Queue depths | ops.queues.{documents,diagnostics,ai,reports} | 120s | P2 backlog / P1 failed spike |
| Emergency switches | ops.emergency.disable* | 120s | P0 unexpected flip |
| Pilot / registration gates | ops.pilot.* | 120s | P0 if public registration true in prod |
| Payment fulfilment lag | DB: SUCCEEDED payment without FULFILLED purchase | 5m | P0 |
| AI budget / acceptance calls | `ai_acceptance_provider_calls` (when migrated) | 5m | P0 exhaustion / ungoverned |
| ClamAV / upload failures | worker metrics / failed document jobs | 5m | P1 |
| Korapay webhook rejects | `payment_events` signature_valid=false rate | 5m | P0 |

## Redaction

Dashboards must not display secrets, full customer financial documents, bank account numbers, or raw provider payloads containing PII.

## Activation prerequisite

Owner approval for monitor vendor + destination contacts. Templates under `deploy/ops/` only until authorized.
