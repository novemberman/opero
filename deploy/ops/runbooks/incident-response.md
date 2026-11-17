# Opero incident-response runbook (M15)

## Severity

| Sev | Meaning | First response |
|-----|---------|----------------|
| P0 | Financial integrity, cross-tenant, unauthorized payment, ungoverned AI | Page owner; freeze risky flags; preserve evidence |
| P1 | Core outage / failed fulfilment / widespread processing | Stabilize service; communicate; restore |
| P2 | Degraded / delayed | Ticket; monitor; schedule fix |
| P3 | Warning | Digest; backlog |

## Immediate actions (all severities)

1. Capture timestamp, correlation IDs, `/ops/status` snapshot (redacted).
2. Do **not** mutate production data, issue refunds, or enable public features without owner auth.
3. Confirm emergency switches: uploads/checkout disable state.
4. For financial P0: pause new checkouts via existing emergency flag only if owner authorizes.
5. For AI P0: ensure live AI remains disabled in production; kill acceptance mode on rehearsal if needed (owner auth).

## Communication

Use templates in `M15-05-CUSTOMER-OPERATIONS.md`. Prefer case IDs over customer PII in channels.

## Recovery evidence

Record: detection time, mitigation, verification probes (`/health`, `/ready`), residual risk, follow-up defect ID.
