# M15-D1 — Resend Email Foundation

**Date:** 2026-11-18  
**Verdict:** **PARTIAL** (local foundation implemented + tested; not deployed; no live send/receive)  
**Domain:** `opero.africa`  
**Provider:** Resend (owner: sending verified; receiving enabled)

**STOP FOR OWNER REVIEW.**  
No production deployments, live email sends, DNS changes, API-key creation, webhook activation, or customer communications were performed.

---

## 1. Implementation status

| Area | Status |
|------|--------|
| `@opero/email` provider-neutral package | **Done** |
| Resend outbound adapter (retry, idempotency) | **Done** (package + existing API sync path) |
| Queue-backed outbound (`email` BullMQ queue) | **Done** (API enqueue + worker processor) |
| Delivery status tracking + suppressions | **Done** (Prisma models + webhook handler) |
| Webhook Svix signature verification | **Done** |
| Templates (verify, invite, diagnostic, report, receipt, security) | **Done** |
| Inbound webhook + routing + idempotent ingest | **Done** (metadata-only; body fetch deferred) |
| Attachment policy + malware hook points | **Done** (allowlist; scan status PENDING/SKIPPED) |
| Secret redaction helpers | **Done** |
| Tenant isolation for inbound ops mail | **Done** (`organizationId` always null on ops routes) |
| Production deploy / live webhook | **Not done** (requires owner approval) |
| UptimeRobot → ops@ via Resend path | **Documented limitation** (not automatic) |

**Baseline git HEAD (pre-commit):** `442134a403a3969d00f77e5aeb18c88748289d28`  
M15-D1 changes are **local uncommitted** in this workspace pending owner review/commit.

---

## 2. Workstream A — Provider / DNS verification (read-only)

### 2.1 Existing integration

Prior state: API-local `EmailPort` → Resend HTTPS (`apps/api/src/auth/email/`) with sync send, 3× retry, Idempotency-Key. No queue, no inbound, no delivery webhooks, no `opero.africa` docs.

### 2.2 DNS (read-only dig, 2026-11-18)

| Record | Observed | Interpretation |
|--------|----------|----------------|
| MX `opero.africa` | `10 receive-euw1.forge.rmta.net.` | Resend inbound (RMTA) |
| CNAME `send.opero.africa` | `send.forge.rmta.net.` | Resend sending |
| TXT `resend._domainkey.opero.africa` | DKIM `p=…` present | Resend DKIM |
| TXT `_dmarc.opero.africa` | `v=DMARC1; p=none;` | DMARC monitoring mode |

**Sending and receiving use the same domain (`opero.africa`) on Resend forge infrastructure.** Compatible with proposed addresses:

- `support@opero.africa`
- `billing@opero.africa`
- `operations@opero.africa`
- `security@opero.africa`
- outbound from e.g. `noreply@opero.africa` / `Opero <noreply@opero.africa>`

### 2.3 Required API permissions / webhook events

| Item | Requirement |
|------|-------------|
| `RESEND_API_KEY` | Send mail; fetch received email content/attachments when inbound body hydration is enabled |
| `RESEND_WEBHOOK_SECRET` | Svix verify on `POST /api/v1/email/webhooks/resend` |
| Outbound events | `email.sent`, `email.delivered`, `email.bounced`, `email.complained` (+ optional delayed/open/click) |
| Inbound events | `email.received` |
| Dashboard | Create webhook endpoint pointing at production API; enable receiving for `*@opero.africa` (owner) |

**Inbound mechanism:** Resend Receiving → `email.received` webhook (metadata only) → Opero ingest → later `emails.receiving.get` for body (not activated live this gate).

---

## 3. Workstream B — Outbound readiness

| Capability | Implementation |
|------------|----------------|
| Provider-neutral types | `@opero/email` `EmailProvider` / `EmailMessage` |
| Resend implementation | `ResendEmailProvider` (+ legacy Nest `ResendEmailService` for sync auth) |
| Queue-backed delivery | `OutboundEmailService.enqueue` → BullMQ `email` / `email.send` → worker |
| Idempotency | DB unique `idempotency_key` + Resend `Idempotency-Key` + Bull `jobId` |
| Retry / backoff | Provider 3× + BullMQ exponential attempts |
| Delivery status | `outbound_email_messages.status` + `email_delivery_events` |
| Webhook signature | `verifyResendWebhook` (Svix HMAC) |
| Secret redaction | `redactEmailSecrets` + logger redact paths |
| Tenant audit | `audit_events` on queue/suppress/send/inbound |
| Suppression | `email_suppressions` on bounce/complaint |

**Templates:** account verification, team invitation, diagnostic completion, report availability, payment receipt, security notification (+ password reset retained).

Auth flows still use **sync** `EmailPort` (immediate verify/reset). New product mail should prefer `OutboundEmailService.enqueue`.

---

## 4. Workstream C — Inbound readiness

| Capability | Implementation |
|------------|----------------|
| Webhook | `POST /api/v1/email/webhooks/resend` (CSRF exempt; rawBody enabled) |
| Signature verification | Required `RESEND_WEBHOOK_SECRET` |
| Idempotent ingest | Unique `provider_email_id` / `provider_event_id` |
| Safe metadata | Subject/from/to/route/flags only — **no MIME body in DB** |
| Routing | support→SUPPORT, billing→BILLING, operations→OPERATIONS, security→SECURITY |
| Cross-tenant | Ops routes force `organizationId=null` |
| Attachments | Allowlist + size cap; scanStatus PENDING until ClamAV hydration job (future) |
| Retention | `retention_until` default +90 days |

---

## 5. Workstream D — UptimeRobot integration limitations

| Fact | Implication |
|------|-------------|
| Free plan notifies only personal contact `9051319` → `mailbiggerdee@gmail.com` | Resend inbound does **not** receive those alerts unless Gmail forwards to `operations@opero.africa` |
| Production monitors already attach `9051319` (M15-R3C) | Preserve; do not purchase seats |
| Resend MX receives `operations@opero.africa` | After Gmail→ops forward is verified, inbound webhook can classify UptimeRobot subjects via `isLikelyUptimeRobotAlert` |
| `/ops/status` | Remains private; not used for external monitoring |

**Secure alternatives if Gmail forward unavailable:**

1. Owner-operated Gmail filter → `operations@opero.africa` (preferred Free path; M15-R3C).  
2. Resend inbound only for native `@opero.africa` mail (support/billing/security).  
3. Paid UptimeRobot notify seats (separate purchase auth — out of scope).  

**Non-production Down/Up acceptance test (prepared, not run):** temp httpbin monitor → ≥10 min Down/Up → confirm Gmail → forward → `operations@` → Resend `email.received` → Opero `OPERATIONS` row with `uptimeRobotAlert=true`. Requires `AUTHORIZE OPERO M15-R3C NOTIFICATION RETEST` (+ webhook live).

---

## 6. Workstream E — Quality evidence

| Check | Result |
|-------|--------|
| `@opero/email` vitest | **13 passed** |
| API email/auth/csrf unit tests | **23 passed** |
| Prisma validate | **PASS** |
| API typecheck | **PASS** |
| Worker typecheck | **PASS** |
| API build | **PASS** |
| Worker build | **PASS** |

Covered: webhook signatures (valid/forged/tolerance), duplicate inbound, routing/tenant null, attachment deny, suppression, template idempotency keys, retry/redaction, existing Resend sync adapter tests.

---

## 7. Migration / deployment requirements

### Migration (not applied to production)

`packages/database/prisma/migrations/20261118020000_m15_d1_resend_email_foundation/`

Tables: `outbound_email_messages`, `email_delivery_events`, `inbound_email_messages`, `email_suppressions` (+ enums).

### Deploy dependencies (owner-authorized later)

1. Commit M15-D1 code; migrate production DB.  
2. Set Railway: `MAIL_DRIVER=resend`, `RESEND_API_KEY`, `MAIL_FROM_ADDRESS=Opero <noreply@opero.africa>`, `RESEND_WEBHOOK_SECRET`.  
3. Worker must share the same mail env (now validated in worker env schema).  
4. Create Resend webhook → `https://<api-host>/api/v1/email/webhooks/resend` with outbound + `email.received`.  
5. Confirm receiving addresses exist for support/billing/operations/security.  
6. Complete Gmail forward (M15-R3C) before relying on UptimeRobot→ops via Resend.  
7. No live customer mail until separately authorized.

---

## 8. Remaining owner approvals

| Approval | Purpose |
|----------|---------|
| Commit / PR of M15-D1 | Land foundation code |
| `AUTHORIZE … PRODUCTION MIGRATE` (or program phrase) | Apply email migration |
| Deploy API+worker with Resend env | Activate queue + webhook endpoint |
| Create Resend webhook in dashboard | Live signature-verified events |
| Finish M15-R3C Gmail forwarding | UptimeRobot Free → ops@ |
| `AUTHORIZE OPERO M15-R3C NOTIFICATION RETEST` | End-to-end alert proof |
| Authorize live transactional sends | Customer-facing templates |

---

## 9. Report fields

| Field | Value |
|-------|-------|
| Implementation status | Local foundation **PARTIAL** — code+tests ready; not live |
| DNS / provider verification | **PASS** (read-only) — Resend send+receive on `opero.africa` |
| Outbound readiness | **PASS** locally |
| Inbound readiness | **PASS** locally (metadata ingest) |
| Operational email routing | Mapped; waiting on live webhook + mailbox use |
| UptimeRobot limitations | Free → Gmail only; Resend path needs forward |
| Test evidence | §6 |
| Release SHA | Baseline `442134a…`; M15-D1 uncommitted |
| Deployment requirements | §7 |
| Remaining approvals | §8 |

---

**M15-D1 OVERALL: PARTIAL**  
**Local engineering: PASS · Production activation: BLOCKED pending owner approvals**

**STOP FOR OWNER REVIEW.**
