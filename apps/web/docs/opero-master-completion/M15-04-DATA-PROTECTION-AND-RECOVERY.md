# M15-04 — DATA PROTECTION AND RECOVERY

**Date:** 2026-11-17  
**Status:** DRAFT — OPERATIONAL READINESS (mixed verified / UNVERIFIED)  
**Local workspace SHA:** `27bb347c543f425c102e128075e63d7c77b9ff80`  
**Platform:** Next.js, NestJS, worker, Postgres, Redis, Prisma, ClamAV, private S3, Railway

### Hard rules (non-negotiable)

- No production data mutation for this gate.
- Do **not** enable public signup, uploads, checkout, or live AI without separate owner authorization.
- No payments or refunds as part of this checklist.
- No deploy without owner auth.
- No fabricated evidence — mark gaps **UNVERIFIED**; never invent **PASS**.

**STOP FOR OWNER REVIEW.**

---

## 1. Evidence summary

| Control | Status | Evidence / notes |
|---------|--------|------------------|
| Tenant isolation (org-scoped queries / IT) | **PASS** (code + M8 IT) | Documents/diagnostics/reports/billing/AI refuse cross-tenant; alert domain `tenant_isolation` P0 |
| RBAC (OWNER/ADMIN/MEMBER patterns) | **PASS** (code + M8) | Membership roles; privileged ops require tokens / OWNER gates |
| Auth session + CSRF | **PASS** (M8 `security.integration.test.ts`) | Health/ready CSRF-exempt; ops status not exempt |
| Signed GET URLs | **PASS** (code) | `packages/object-storage/src/s3.storage.ts` `presignGetObject` via `@aws-sdk/s3-request-presigner` |
| Private object storage | **PASS** (architecture + code) | S3 driver; quarantine + documents buckets (`S3_QUARANTINE_BUCKET` default `opero-quarantine`) |
| Shared physical bucket residual | **ACCEPTED_RISK** (M8 D-P2-001) | Separate quarantine/reports credentials remapping **not** done in prod this program |
| ClamAV scan path | **PASS** (code + prior prod probes) | `ClamAvScanner`; ops rule `clamav-down` P1; historical prod ClamAV Online in phase-9 plans |
| Quarantine before promote | **PASS** (code + upload pipeline) | Quarantine key + scan status gate |
| Encryption in transit | **PASS** (platform TLS) | Public HTTPS endpoints; internal Railway networking assumed |
| Encryption at rest (S3/Postgres) | **UNVERIFIED** (provider default not re-attested this gate) | Do not claim custom KMS without proof |
| Secrets handling | **PASS** (code patterns) | Env-parsed secrets; no secrets in health/ready bodies |
| PII/secret redaction helper | **PASS** (code) | `redactSensitive` in `packages/shared/src/ops-monitoring.ts` |
| Log redaction wired everywhere | **PARTIAL_LOCAL** | API pino redact paths present; worker pino redact parity added in M15 follow-up (`apps/worker/src/app.module.ts`). Universal proof every sink uses `redactSensitive` still **UNVERIFIED**. |
| Backup / PITR (Railway Postgres) | **UNVERIFIED** (this M15 snapshot) | Historical A9 evidence existed (`enabled`/`bucketWired`/`live.available`); **re-verify in Railway UI before relying** |
| Daily volume backup schedule | **UNVERIFIED** (this M15 snapshot) | Previously configured in A9; not re-probed here |
| Retention purge dry-run | **PASS** (code) | `RetentionPurgeService.dryRun` — no mutations |
| Soft-delete documents | **PASS** (code) | `DocumentsService.softDelete` + `retentionUntil` |
| Hard purge / legal-hold execute | **NOT ENABLED** | D-P1-011 PARTIAL_LOCAL; owner policy required |
| Account export / closure automation | **UNVERIFIED / PARTIAL** | Soft-delete + support process; no full automated closure proven |
| Security incident runbook | **DOCUMENTED HERE** | Operational template; external paging destinations **UNVERIFIED** |

---

## 2. Tenant isolation & RBAC

### Expected controls

- Every document, diagnostic, report, payment, and AI run is bound to `organizationId`.
- Cross-tenant access must fail closed (integration tests cover documents/diagnostics/reports/billing; AI worker refuses mismatched tenant job context).
- Role elevation / unexpected OWNER grant is a **P0** (`privilege_change` in `ops-monitoring.ts`).

### Ops response

| Signal | Severity | Immediate action |
|--------|----------|------------------|
| Cross-tenant resource access | P0 | Freeze affected sessions; preserve audits; owner+security review; do not mutate prod data without auth |
| Unexpected privilege change | P0 | Revoke elevated role if safe; rotate session secrets only with owner auth |

---

## 3. Object storage, signed URLs, ClamAV, quarantine

| Stage | Control |
|-------|---------|
| Upload init | Tenant-prefixed quarantine object key |
| Malware | ClamAV scan; infected/failed must not promote |
| Promote | Clean objects move to documents bucket/prefix |
| Download | Time-limited **presigned GET** (`presignGetObject`); no public-read bucket policy assumed |
| Reports PDF | Tenant-prefixed report keys (M8); worker integrity path must not invent PDFs |

**Residual:** Shared physical bucket credential separation (M8) remains **ACCEPTED_RISK** until owner-authorized cutover.

**ClamAV unavailable:** Treat as P1 — block uploads (emergency disable uploads if needed) rather than unscanned promote.

---

## 4. Encryption & secrets

| Layer | Posture | Status |
|-------|---------|--------|
| TLS to clients | Railway/public HTTPS | Assumed **PASS**; cert details **UNVERIFIED** this gate |
| DB credentials | `DATABASE_URL` via platform secrets | **PASS** pattern |
| CSRF / session secrets | Required in API env parse | **PASS** (code) |
| Payment / OpenAI keys | Env only; redact patterns cover `sk_live` / Bearer / JWT-like | **PASS** helper |
| At-rest encryption | Provider defaults (Postgres volume, S3) | **UNVERIFIED** without current dashboard attestation |
| Secret rotation drill | — | **UNVERIFIED** |

Never paste live secrets into tickets, chat, or these docs.

---

## 5. PII in logs

- Use `redactSensitive` for structured attributes before emit (`ops-monitoring.ts`).
- Redacts key names matching password/secret/token/api key/cookie/private key and value patterns for live/test secrets, Bearer tokens, JWT-shaped strings.
- Worker logger now includes pino `redact` paths aligned with API (authorization/cookie/password/token/csrf/`KORAPAY_SECRET_KEY`/`OPENAI_API_KEY`).
- **Gap:** Blanket proof that every log sink also calls `redactSensitive` for structured attributes is **UNVERIFIED**. Prefer structured events over free-text dumps of request bodies.

---

## 6. Backup & PITR (mark clearly)

### Historical evidence (not re-validated in M15-04 writing)

Prior phase-9 / A9 reports recorded Railway Postgres PITR roughly as:

- `enabled=true`, `bucketWired=true`, `live.available=true`
- ~4 weeks / last 4 full backups (per Railway docs + plan at that time)
- Live SSH coverage/archiver probes sometimes **WARN** / flake

### M15-04 disposition

| Item | M15 status |
|------|------------|
| PITR currently enabled | **UNVERIFIED** — confirm in Railway Postgres settings before any restore reliance |
| Backup retention window | **UNVERIFIED** |
| Last successful full backup ID/time | **UNVERIFIED** |
| Restore drill currency | **UNVERIFIED** (do not assume A9 drill still current) |
| Point-in-time restore authorization | Owner-only; never run as part of routine ops without auth |

**Do not claim PASS for current Railway backup settings without a fresh read-only screenshot/API probe.**

---

## 7. Retention, deletion, export, closure

### Soft-delete (exists)

- `DocumentsService.softDelete` sets deletion state + `deletedAt`.
- `retentionUntil` computed at create; candidates listed when `deletionStatus=DELETED` and `retentionUntil < now`.

### Hard purge (not enabled)

`RetentionPurgeService` (`apps/api/src/documents/retention-purge.service.ts`):

- `dryRun` / `listExpiredSoftDeleted` only
- Notes explicitly: no objects/rows deleted; execute path requires owner policy + separate flag
- Soft-delete may best-effort remove object bytes at delete time; hard purge of residual keys/DB rows is **NOT ENABLED**

### Account export / closure (operational)

| Step | Guidance | Status |
|------|----------|--------|
| Customer export request | Support case; export available report/PDF artifacts customer already entitled to | Process **DOCUMENTED**; automation **UNVERIFIED** |
| Soft-delete org documents | Use product delete paths; tenant-scoped | **PASS** code |
| Hard purge after retention | Blocked pending owner policy | **NOT ENABLED** |
| Auth credential disable | Disable login / revoke sessions with owner/ops auth | Runbook-level |
| Payment/entitlement revoke | Separate billing workflow; no refunds without owner | See M15-05 |
| Legal hold | If litigation/regulatory hold — **do not purge** | Policy **UNVERIFIED** formally |

---

## 8. Settlement / financial data integrity (cross-link)

M14-A live probe `opero_6c6ee737de014c8a9e57fdf63275604b`: collection **PASS**; settlement batch + bank payout **UNVERIFIED** (settlements API 401; wallet balance not attributable). Local helpers in `packages/payments/src/settlement-reconciliation.ts` preserve the three-layer model and must not collapse wallet balance into settlement proof.

---

## 9. Security incident runbook (template)

### Severity quick map (`ops-monitoring.ts`)

| Domain examples | Default severity |
|-----------------|------------------|
| Tenant isolation, privilege change, financial integrity, payment fulfilment, Korapay webhook, AI budget, ungoverned AI, emergency switch | **P0** |
| API/web down, worker heartbeat, DB/storage/ClamAV, upload/diagnostics/AI provider fail, auth anomalies | **P1** |
| Queue backlog / elevated failed jobs | **P2** |

### Immediate actions (all severities)

1. **Contain** — prefer emergency switches (uploads/checkout) and AI kill-switch over data mutation.  
2. **Preserve evidence** — audits, payment_events, deploy IDs, correlation IDs; redact secrets.  
3. **Do not** invent fixes that alter production balances, entitlements, or customer files without owner auth.  
4. **Communicate** — use M15-05 incident templates; assign a case ID.  
5. **Recover** — restore from PITR only with owner auth after current backup posture is verified.  
6. **Post-incident** — defect register entry; no silent prod edits.

### P0 containment cheatsheet

| Incident | First switches |
|----------|----------------|
| Suspected data exposure | Disable uploads; rotate exposed secrets (owner); review signed URL TTLs |
| Payment integrity | Keep checkout emergency **ON** (disabled); no manual fulfilment |
| Malware / ClamAV down | Disable uploads; quarantine investigation |
| Ungoverned AI | `AI_PROVIDER=mock`, `AI_ACCEPTANCE_MODE=false` |

---

## 10. Gaps

- Current Railway PITR/backup settings **UNVERIFIED** in this document.
- Encryption-at-rest attestation **UNVERIFIED**.
- Universal log redaction coverage **UNVERIFIED**.
- Hard purge / legal-hold execute **NOT ENABLED**.
- Account closure end-to-end automation **UNVERIFIED**.
- Shared bucket credential separation still **ACCEPTED_RISK**.
- External alert destinations for P0/P1 rules **UNVERIFIED**.

---

## 11. Owner approvals required

1. Fresh read-only confirmation of Railway Postgres PITR + backup retention (or accept **UNVERIFIED** risk in writing).  
2. Any restore, hard purge enablement, legal-hold policy, or bucket credential cutover.  
3. Secret rotation that forces customer re-login.  
4. Any production deploy related to storage/security controls.

**STOP FOR OWNER REVIEW.**
