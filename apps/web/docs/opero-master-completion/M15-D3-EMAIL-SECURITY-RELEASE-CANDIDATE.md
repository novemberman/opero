# M15-D3 — Email Security Completion and Release Candidate

**Date:** 2026-11-18  
**Authorization:** Autonomous local engineering, isolated mock testing, and release preparation only  
**Verdict:** **PASS** (local security RC) / live+production **BLOCKED**  
**Domain:** `opero.africa`  
**Provider:** Resend  

**STOP FOR OWNER REVIEW.**  
No live Resend calls, production deployments, production migrations, DNS changes, webhook activation, purchases, or customer communications were performed.

---

## Report summary

| Field | Value |
|-------|--------|
| Overall | **PASS** for local email security RC + mock acceptance |
| Release SHA | `c57bc921b5313610e92098d547826445a17eca4c` |
| Migrations | `20261118020000_m15_d1_resend_email_foundation` + `20261118064745_m15_d3_email_security_completion` (local only) |
| Attachment scan | **PASS** (EICAR + MIME deny + fail-closed + quarantine/promote) |
| Retention purge | **PASS** (legal hold, idempotent purge, audit, tenant scope) |
| Live integration | Prepared only — **BLOCKED** pending owner auth |
| Production rollout | **BLOCKED** |

---

## Phase 1 — Inbound attachment security

### Findings → fixes

| Gap (M15-D2) | Fix |
|--------------|-----|
| Hydrate/scan path not implemented | Worker `email.inbound.hydrate` processor |
| Attachments metadata-only | Authenticated `ResendReceivingClient` list+download |
| No quarantine rows | `inbound_email_attachments` + object-storage quarantine keys |
| ClamAV not wired for email | Shared `MalwareScannerPort` (ClamAV / mock) in email worker module |
| Fail-open risk if scanner down | Fail closed: `scanStatus=ERROR`, audit, throw for Bull retry |
| Path traversal | `sanitizeAttachmentFilename` + key access asserts |
| Cross-tenant risk | Ops keys `email/inbound|accepted/...`; tenant keys `org/{id}/...`; mismatch throws |
| Raw content in logs | Only safe metadata in logs/audits; never buffer/URL secrets |

### Acceptance matrix

| Requirement | Result | Evidence |
|-------------|--------|----------|
| Retrieve via authenticated provider APIs | **PASS** | `ResendReceivingClient` Bearer list; HTTPS download |
| Size + content-type limits | **PASS** | `isAllowedInboundAttachment` before download |
| Quarantine before processing | **PASS** | put → scan → promote only if CLEAN |
| Scan with ClamAV | **PASS** (wiring) | Worker uses `ClamAvScanner` when `DOCUMENT_SCANNER_DRIVER=clamav` |
| Fail closed if scanning unavailable | **PASS** | Unit test UNAVAILABLE → throw |
| Reject infected / unsupported | **PASS** | EICAR → INFECTED (no promote); exe MIME → SKIPPED no download |
| Prevent path traversal / unsafe names | **PASS** | `../../evil.exe` → `evil.exe`; unsafe key reject |
| Prevent cross-tenant attachment access | **PASS** | `assertInboundAttachmentKeyAccess` |
| No raw attachment content in logs | **PASS** | Audit metadata only (`safeFilename`, sizes, signatures) |
| Preserve scan evidence + audits | **PASS** | Attachment rows + `email.inbound.attachment_*` audits |

### EICAR / fixtures

Isolated `MockInboundAttachmentSource` + `mockEicarAttachment()` + `MockMalwareScanner("INFECTED")`. No live ClamAV requirement for unit acceptance; local compose ClamAV remains available for optional manual probe.

---

## Phase 2 — Retention and deletion

| Requirement | Result |
|-------------|--------|
| Configurable retention | **PASS** — `EMAIL_RETENTION_DAYS` (default 90) at ingest/enqueue |
| Scheduled purge | **PASS** — BullMQ `upsertJobScheduler` every `EMAIL_PURGE_INTERVAL_MS` |
| Safe deletion of bodies/attachments | **PASS** — object delete + redact subject/from + clear keys/hashes |
| Legal hold exceptions | **PASS** — `legalHold=true` skipped by `isEmailPurgeEligible` |
| Idempotent purge | **PASS** — `purgedAt` gate; missing objects ignored |
| Failure recovery / retry | **PASS** — Bull job; storage delete errors swallowed for missing; scanner fail throws |
| Audit records | **PASS** — `email.inbound.purged` / `email.outbound.purged` |
| Tenant isolation | **PASS** — optional `organizationId` filter; key asserts on delete |

**Not done:** production record deletion (forbidden this gate). Tests used `MemoryObjectStorage` + mocked Prisma only.

---

## Phase 3 — Release integrity

### Uncommitted audit

**Included in RC commit:** `@opero/email`, API/worker email modules, CSRF/rawBody wiring, env schemas/examples, Prisma schema + D1/D3 migrations, package.json/lockfile email deps, M15-D1/D2/D3 docs + ledger notes.

**Excluded:** unrelated M13/M14 doc churn, diagnostics comment edits, misc historical untracked docs/scripts, `AGENTS.md`, Playwright artifacts.

### Secrets

No real Resend API keys or webhook secrets in RC paths (synthetic redaction fixture only).

### Test / build evidence

| Check | Result |
|-------|--------|
| `@opero/email` vitest | **17 passed** |
| API email/auth/csrf | **31 passed** |
| Worker email | **10 passed** |
| `prisma validate` + local `migrate deploy` | **PASS** (isolated Postgres) |
| API + worker typecheck | **PASS** |
| API + worker build | **PASS** |

### Migration validation (isolated PostgreSQL)

Applied locally only:

1. `20261118020000_m15_d1_resend_email_foundation`
2. `20261118064745_m15_d3_email_security_completion`

Verified `\d inbound_email_attachments` and retention/legal_hold columns.

### Rollback / backward compatibility

| Item | Notes |
|------|-------|
| Forward-only migrations | Additive tables/columns; existing auth sync Resend path unchanged |
| Rollback (manual) | Drop `inbound_email_attachments`; drop D3 columns; then drop D1 email tables/enums if fully reverting |
| Runtime without webhook secret | Webhook returns 401 (fail closed) — safe |
| `MAIL_DRIVER=dev` | Hydrate source disabled (empty list → SKIPPED); no Resend network |

### Release SHA

**`c57bc921b5313610e92098d547826445a17eca4c`** — `feat(email): complete Resend security RC with attachment scan and purge`

Not pushed. Not deployed.

---

## Phase 4 — Live integration preparation (not executed)

### Prerequisites

| Item | Requirement |
|------|-------------|
| Credential | Dedicated Resend API key (not shared personal; rotate-ready) |
| Webhook secret | Svix secret from Resend webhook endpoint |
| Environment | Prefer local tunnel or `korapay-rehearsal` — **not** production first |
| Outbound | One owner-controlled recipient |
| Inbound | One message to `operations@opero.africa` |
| Data | No customer data; synthetic subjects only |
| Features | No public registration/checkout; emergencies unchanged |

### Exact owner authorization phrase (example)

```text
AUTHORIZE OPERO M15-D3 LIVE EMAIL ACCEPTANCE
environment=<local-tunnel|korapay-rehearsal>
outbound_to=<owner-controlled-address>
inbound_to=operations@opero.africa
max_outbound_messages=1
max_inbound_messages=1
allow_webhook=yes
cleanup=yes
```

Also required beforehand (as applicable): migrate auth, Resend env install, webhook activate.

### Rollback / shutdown

1. Disable webhook in Resend dashboard.  
2. Set `MAIL_DRIVER=dev` or remove keys on the test env.  
3. Set `EMAIL_PURGE_ENABLED=false` if needed during cleanup.  
4. Delete test inbound/outbound/attachment rows and quarantine objects in the **isolated** env only.  
5. Leave production untouched.

---

## Production rollout prerequisites

1. Owner review of this RC + release SHA.  
2. Production migrate D1 then D3 (separate migrate auth).  
3. Install Resend env on API **and** worker (`MAIL_DRIVER=resend`, key, from, webhook secret, retention/purge settings).  
4. Deploy API + worker (rawBody, hydrate, purge scheduler).  
5. Activate Resend webhook to `POST /api/v1/email/webhooks/resend`.  
6. Confirm ClamAV healthy (`DOCUMENT_SCANNER_DRIVER=clamav`).  
7. Confirm object-storage quarantine/documents buckets.  
8. Run authorized one-send/one-receive acceptance.  
9. Only then enable broader transactional templates for customers (separate auth).

---

## Verdict

**M15-D3 OVERALL: PASS** (local email security completion + clean RC)  

**Live Resend / production deploy / production migrate: BLOCKED** pending owner authorization.

**STOP FOR OWNER REVIEW.**
