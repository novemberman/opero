# M15-D2 — Resend Integration Preflight

**Date:** 2026-11-18  
**Authorization:** Autonomous local engineering + non-billable mock testing only  
**Verdict:** **PARTIAL**  
**Domain:** `opero.africa`  
**Provider:** Resend  

**STOP FOR OWNER REVIEW.**  
No live email sending, external webhook activation, production deployments, production migrations, DNS changes, purchases, payments, live AI calls, public registration, checkout activation, or customer invitations were performed.

---

## Report summary

| Field | Value |
|-------|--------|
| Overall | **PARTIAL** — mock acceptance **PASS**; live/production activation **BLOCKED** |
| Release SHA | Baseline HEAD `442134a403a3969d00f77e5aeb18c88748289d28` — M15-D1/D2 email work is **local uncommitted** (no email release commit yet) |
| Migration | `20261118020000_m15_d1_resend_email_foundation` — applied **local only**; **not** production |
| Isolated env | **READY** for mock: local `compose.yaml` Postgres/Redis + `MAIL_DRIVER=dev` |
| Security verification | **PASS** (signature, CSRF exempt+Svix, redaction, tenant null on ops inbound) |
| Mock tests | **PASS** — `@opero/email` 13 · API email/auth/csrf 31 · worker email 3 |
| Live test | Prepared only — requires separate owner phrases (Phase 4) |
| Production deploy | **BLOCKED** pending commit + migrate + env + webhook auth |

---

## Phase 1 — Release audit

### 1.1 M15-D1 implementation inspected

| Area | Evidence | Status |
|------|----------|--------|
| Provider-neutral adapter | `packages/email` (`EmailProvider`, `ResendEmailProvider`, `MockEmailProvider`) | PASS |
| Outbound queue | `OutboundEmailService.enqueue` → BullMQ `email` / `email.send` → `EmailSendProcessor` | PASS |
| Idempotency | DB unique `idempotency_key` + Resend `Idempotency-Key` + Bull `jobId=email:{key}` | PASS |
| Retry / backoff | Provider 3× + BullMQ exponential (`attempts: 3`, delay 2s) | PASS |
| Delivery events | `EmailWebhooksController.applyOutboundDeliveryEvent` + `email_delivery_events` | PASS |
| Svix verification | `verifyResendWebhook` + rawBody in API `main.ts` | PASS |
| Inbound routing | support/billing/operations/security → routes; else UNKNOWN | PASS |
| Suppression | bounce/complaint → `email_suppressions`; enqueue short-circuits | PASS |

Baseline documentation: `M15-D1-RESEND-EMAIL-FOUNDATION.md` (PARTIAL; not deployed).

### 1.2 Credentials / unrelated changes

| Check | Result |
|-------|--------|
| Real `re_…` / `whsec_…` secrets in email RC paths | **None** (test fixtures use synthetic values; redaction covered) |
| `.env.example` / `.env.staging.example` | Placeholders only; empty keys |
| Local `.env` | `MAIL_DRIVER=dev`; no Resend key installed for this gate |
| Unrelated workspace dirt (exclude from email RC commit) | Pre-existing doc/diagnostics edits (`M13`/`M14` reports, diagnostics comments, misc M15-R3 docs) — **do not bundle** into the email release commit |

### 1.3 Migration + rollback implications

**Migration:** `packages/database/prisma/migrations/20261118020000_m15_d1_resend_email_foundation/`

**Creates:**

- Enums: `OutboundEmailStatus`, `InboundEmailRoute`, `InboundEmailScanStatus`, `EmailSuppressionReason`
- Tables: `outbound_email_messages`, `email_delivery_events`, `inbound_email_messages`, `email_suppressions`
- FKs: outbound/inbound `organization_id` → `organizations` (`ON DELETE RESTRICT`)
- Delivery events cascade-delete with outbound row

**Rollback implications (manual; no down migration shipped):**

1. Drop tables in order: `email_delivery_events` → `outbound_email_messages` / `inbound_email_messages` / `email_suppressions`.
2. Drop the four enums.
3. Safe only when no production dependency on these tables exists (currently none in production).
4. Does **not** reverse Resend dashboard/DNS state.

**Local note:** `prisma migrate deploy` on this workstation also applied two previously pending local migrations (`m6_report_generate_entitlement`, `m14b_ai_acceptance_budget`) while catching up. **Production was not migrated.**

### 1.4 Tenant authorization + inbound routing

| Control | Behavior | Verdict |
|---------|----------|---------|
| Ops inbound | `InboundEmailService` always sets `organizationId: null` | PASS |
| Routing layer | `resolveInboundRoute` has no `organizationId` field | PASS |
| Outbound tenant | Optional `organizationId` on enqueue; worker scopes lookup when present | PASS |
| Cross-tenant | Shared ops mailboxes never auto-attributed to a customer org | PASS |

### 1.5 Webhook signature enforcement

| Control | Behavior | Verdict |
|---------|----------|---------|
| Missing `RESEND_WEBHOOK_SECRET` | `401 RESEND_WEBHOOK_NOT_CONFIGURED` | PASS |
| Invalid Svix signature / payload | `400 RESEND_WEBHOOK_INVALID` | PASS |
| Timestamp tolerance | Default 300s; outside → reject | PASS |
| CSRF | `/email/webhooks/resend` exempt; Svix is the authn | PASS |
| Raw body | Nest `rawBody: true` for signature material | PASS |

### 1.6 Attachments + malware safeguards

| Control | Status | Notes |
|---------|--------|-------|
| MIME allowlist + 10 MiB cap | **PASS** (package helper + unit tests) | `isAllowedInboundAttachment` |
| Webhook stores metadata only | **PASS** | No MIME body persisted |
| `scanStatus` | PENDING if attachments present; else SKIPPED | PASS |
| ClamAV hydration / reject-on-scan | **PARTIAL** | Hook points exist; download+scan worker path **not** live yet |

### 1.7 Redaction + retention

| Control | Status |
|---------|--------|
| `redactEmailSecrets` / safe audit metadata | PASS |
| Outbound stores `body_sha256` only (no plaintext body) | PASS |
| Delivery `payload_redacted` metadata-only | PASS |
| Inbound `retention_until` default +90 days | PASS |
| Automated retention purge job | **Not shipped** (field ready; purge process owner-gated later) |

### 1.8 Clean release candidate (proposed commit set)

**Include:**

- `packages/email/**`
- `packages/database/prisma/schema.prisma`
- `packages/database/prisma/migrations/20261118020000_m15_d1_resend_email_foundation/**`
- `apps/api/src/email/**`
- `apps/worker/src/email/**`
- API/worker wiring: `app.module.ts`, `config/env.ts`, `main.ts` (rawBody), CSRF exempt + test, auth email template wrappers, package.json / lockfile deps
- `.env.example`, `.env.staging.example`
- Docs: `M15-D1-RESEND-EMAIL-FOUNDATION.md`, `M15-D2-RESEND-INTEGRATION-PREFLIGHT.md`

**Exclude from email RC:** unrelated M13/M14 doc churn, diagnostics comment edits, unrelated M15-R3 artifacts unless separately authorized.

**Release SHA after commit:** *TBD* (currently uncommitted on top of `442134a…`).

---

## Phase 2 — Isolated environment

### Recommended environment

| Rank | Environment | Why |
|------|-------------|-----|
| **1 (use now)** | **Local compose** (`opero-postgres`, `opero-redis`, optional ClamAV) + API/worker with `MAIL_DRIVER=dev` | DB/queue/secrets isolated on `127.0.0.1`; no customer data required; no public webhook; no billable Resend |
| 2 (later live prep) | `korapay-rehearsal` API/worker only | Separate Railway service set; still needs owner auth before Resend keys/webhook |
| 3 (forbidden this gate) | Production | Customer surface; billable sends; live webhook |

### Isolation checklist

| Requirement | Local status |
|-------------|--------------|
| Database isolation | **PASS** — local Postgres `127.0.0.1:54329`; email tables present after local migrate |
| Queue isolation | **PASS** — local Redis `127.0.0.1:63799`; BullMQ queue name `email` |
| Secret isolation | **PASS** — `MAIL_DRIVER=dev`; Resend secrets unset; no webhook secret installed |
| Webhook accessibility | **N/A for mock** — endpoint code present; not exposed publicly; external Resend webhook **not** created |
| No customer data | **PASS** — unit/mocks only; no production DB access |
| No production feature activation | **PASS** |

### Prepared Resend configuration (not installed / not activated)

**Environment variables (API + worker):**

```bash
MAIL_DRIVER=resend
RESEND_API_KEY=                 # owner-supplied; never commit
MAIL_FROM_ADDRESS=Opero <noreply@opero.africa>
MAIL_TIMEOUT_MS=15000
RESEND_WEBHOOK_SECRET=          # Svix secret from Resend webhook UI after creation
```

**Webhook (dashboard — create only after separate auth):**

| Field | Value |
|-------|--------|
| Endpoint URL | `https://<api-host>/api/v1/email/webhooks/resend` |
| Outbound events | `email.sent`, `email.delivered`, `email.bounced`, `email.complained` (+ optional delayed/open/click) |
| Inbound event | `email.received` |
| Signing | Svix → copy secret → `RESEND_WEBHOOK_SECRET` |

**Local mock substitute:** keep `MAIL_DRIVER=dev` (filesystem under `MAIL_DIR`) or inject `MockEmailProvider` in tests — **no network I/O**.

---

## Phase 3 — Mock acceptance results

| Scenario | Result | Evidence |
|----------|--------|----------|
| Outbound message creation | **PASS** | `OutboundEmailService` unit + worker processor SENT path |
| Duplicate send suppression (idempotency) | **PASS** | DEDUPED on idempotency key; processor skips SENT/DELIVERED/SUPPRESSED |
| Retry and backoff | **PASS** | `@opero/email` retry unit + API `ResendEmailService` 429/timeout retries |
| Delivery event reconciliation | **PASS** | Webhook controller updates status; stores redacted event |
| Invalid webhook signatures | **PASS** | Package + controller tests |
| Replayed webhook events | **PASS** | Timestamp tolerance reject; `providerEventId` / inbound provider id dedupe |
| Inbound routing (support/billing/operations/security) | **PASS** | `inbound-routing.test` + inbound service |
| Cross-tenant isolation | **PASS** | Ops ingest forces `organizationId=null` |
| Attachment rejection / scanning | **PARTIAL** | Allowlist/size **PASS**; ClamAV hydrate/reject path not executed end-to-end |
| Provider failure behavior | **PASS** | Processor marks FAILED + rethrows for Bull retry |
| Suppression handling | **PASS** | Bounce → suppression upsert; enqueue SUPPRESSED without queue |

### Test evidence (this gate)

| Suite | Result |
|-------|--------|
| `pnpm --filter @opero/email test` | **13 passed** |
| API `src/email` + `src/auth/email` + CSRF | **31 passed** |
| Worker `src/email` | **3 passed** |
| `prisma validate` | **PASS** |

---

## Phase 4 — Live acceptance preparation (not executed)

Requires **separate** owner authorization. Prepared plan only.

### Exact authorization requirements

1. **Commit / land M15-D1+D2 email RC** (if not already on the target branch).  
2. **`AUTHORIZE OPERO M15-D2 EMAIL MIGRATION <env>`** — apply `20261118020000_m15_d1_resend_email_foundation` to the named non-prod or prod DB.  
3. **`AUTHORIZE OPERO M15-D2 RESEND ENV <env>`** — install `MAIL_DRIVER=resend`, `RESEND_API_KEY`, `MAIL_FROM_ADDRESS`, `RESEND_WEBHOOK_SECRET` on API **and** worker.  
4. **`AUTHORIZE OPERO M15-D2 RESEND WEBHOOK ACTIVATE <env>`** — create Resend webhook to `POST /api/v1/email/webhooks/resend`.  
5. **`AUTHORIZE OPERO M15-D2 LIVE EMAIL ACCEPTANCE`** with fields:

```text
environment=<local-tunnel|korapay-rehearsal|production>
outbound_to=<owner-controlled-address>
inbound_to=operations@opero.africa
max_outbound_messages=1
max_inbound_messages=1
allow_webhook=yes
cleanup=yes
```

### Live checklist (post-auth only)

1. One outbound test to owner-controlled address via queue path; confirm Resend dashboard + `outbound_email_messages.status`.  
2. One inbound to `operations@opero.africa`; confirm `email.received` → `inbound_email_messages.route=OPERATIONS`, `organizationId=null`.  
3. Verify Svix-signed webhook delivery (forged signature still 400).  
4. Confirm secure ingestion (metadata only; no raw MIME in DB).  
5. Confirm `audit_events` for queue/send/inbound.  
6. Force or observe a delivery failure path (invalid recipient / bounce) → FAILED/BOUNCED + suppression as applicable.  
7. Cleanup: delete test rows / suppressions as needed; disable temporary tunnel; leave production flags unchanged unless separately authorized.

**UptimeRobot Free → ops@** still depends on M15-R3C Gmail forward (out of scope for this live email probe unless included in the auth phrase).

---

## Phase 5 — Production deployment prerequisites

| # | Prerequisite | Status |
|---|--------------|--------|
| 1 | Commit clean email RC; CI green | Pending owner |
| 2 | Production migrate `20261118020000_m15_d1_resend_email_foundation` | **BLOCKED** (needs migrate auth) |
| 3 | Railway API+worker Resend env (including webhook secret) | **BLOCKED** |
| 4 | Deploy API (rawBody + webhook controller) and worker (email processor) | **BLOCKED** |
| 5 | Resend webhook endpoint live + events enabled | **BLOCKED** |
| 6 | Confirm receiving for support/billing/operations/security | Owner dashboard |
| 7 | DNS remains Resend send+receive (already verified read-only in M15-D1) | Observed; no changes this gate |
| 8 | No customer transactional campaigns until separately authorized | Remains gated |
| 9 | Optional: Gmail → `operations@` for UptimeRobot Free | M15-R3C |

---

## Remaining owner approvals

| Phrase / action | Purpose |
|-----------------|--------|
| Commit/PR email RC | Land foundation + preflight |
| `AUTHORIZE OPERO M15-D2 EMAIL MIGRATION <env>` | Apply email schema |
| `AUTHORIZE OPERO M15-D2 RESEND ENV <env>` | Install secrets |
| `AUTHORIZE OPERO M15-D2 RESEND WEBHOOK ACTIVATE <env>` | External webhook |
| `AUTHORIZE OPERO M15-D2 LIVE EMAIL ACCEPTANCE` (+ fields above) | One outbound + one inbound probe |
| Production deploy authorization (program phrase) | Ship API/worker |
| Customer-facing send authorization | Beyond single owner probe |

---

## Verdict

**M15-D2 OVERALL: PARTIAL**

- Local release audit + mock acceptance: **PASS**  
- Isolated mock environment: **READY**  
- Attachment malware e2e + retention purge automation: **PARTIAL**  
- Live email / webhook / production migrate / deploy: **BLOCKED** pending owner authorization  

**STOP FOR OWNER REVIEW.**
