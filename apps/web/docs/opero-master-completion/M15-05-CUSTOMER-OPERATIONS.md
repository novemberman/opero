# M15-05 — CUSTOMER OPERATIONS

**Date:** 2026-11-17  
**Status:** DRAFT — PLAYBOOK ONLY (do **not** invite customers)  
**Local workspace SHA:** `27bb347c543f425c102e128075e63d7c77b9ff80`

### Hard rules (non-negotiable)

- No production data mutation for this gate.
- Do **not** enable public signup, uploads, checkout, or live AI without separate owner authorization.
- No payments or refunds as part of this checklist.
- No deploy without owner auth.
- No fabricated evidence.
- **Do not invite customers** while executing or “testing” this document.

**STOP FOR OWNER REVIEW.**

---

## 1. Evidence table

| Capability | Status | Evidence |
|------------|--------|----------|
| Invitation-only pilot path | **PASS** (code) | `PilotInvitationService` + ops token; `PUBLIC_REGISTRATION_ENABLED=false` required with `PILOT_MODE` in production |
| Public registration | **OFF** (prod posture) | Keep false |
| Synthetic entitlements ops | **PASS** (code; flag off by default) | `/ops/synthetic-entitlements` dual-token; M12-G/H |
| Upload → ClamAV → extract → review | **PASS** (prior M2–M9 / phase-9 paths) | Prod window still emergency-gated |
| Diagnostics | **PASS** (M3) | Rule-based; readiness gates |
| AI interpretation | **Governed in rehearsal; prod OFF** | M14-B6B; prod AI absent |
| Payment + entitlement | **PARTIAL** | M14-A live ₦100 collection+fulfil **PASS**; settlement/payout **UNVERIFIED** |
| Report + PDF | **PASS** (M5/M12 synthetic paths) | Entitlement-gated generate/download |
| Support case ID scheme | **DOCUMENTED HERE** | Not an automated ticketing product |
| Refund API | **NOT IMPLEMENTED** | Korapay dashboard-only if owner later refunds; min refund context from M14-A |
| Financial disclaimer page | **PASS** (draft web page) | `/legal/financial-disclaimers` — **subject to legal review** |
| Legal counsel sign-off | **UNVERIFIED / NO-GO** | External |

---

## 2. End-to-end customer journey (happy path)

Use this as the support map. **Do not** walk a real customer through live payment/AI unless owner-authorized for the restricted pilot (M15-06).

| Step | Actor | System behavior | Support watch-outs |
|------|-------|-----------------|--------------------|
| 1. Onboarding | Ops issues invite | `PilotInvitationService` creates invite; email token; caps/locks | Existing email → conflict; ops token required |
| 2. Accept invite | Customer | Sets password; joins/creates org as OWNER | Public `/register` must stay disabled |
| 3. Members | OWNER/ADMIN | Invite members; RBAC | No cross-org adds |
| 4. Upload | Customer | Quarantine → ClamAV → promote | If emergency uploads ON (disabled), explain window closed |
| 5. Extraction review | Customer | Confirm/map figures; pending material items block readiness | Do not “fix” figures in DB for them |
| 6. Diagnostics | Customer | Rule-based diagnostic run | `INSUFFICIENT_DATA` is valid, not a billing defect |
| 7. AI (optional) | Customer / system | Governed interpretation when enabled | Prod AI **OFF**; do not promise live narratives |
| 8. Payment | Customer | Checkout intent → Korapay → webhook → fulfilment | Redirect alone ≠ success; verify entitlement |
| 9. Report | Customer | Entitled generate / full report | `ENTITLEMENT_REQUIRED` → unlock CTA |
| 10. PDF | Customer | Entitled PDF download | Tenant-prefixed storage; signed URL |
| 11. Support | Ops | Case ID + playbook | No silent entitlement grants |

---

## 3. Support case IDs

Use a stable, human-readable ID in every customer thread and internal note:

```text
OPERO-SUP-YYYYMMDD-NNN
```

Example: `OPERO-SUP-20261117-001`

| Field | Rule |
|-------|------|
| Date | UTC date case opened |
| NNN | Daily sequence starting at 001 |
| Always record | org ID, user email (minimize PII in public channels), report/payment refs if any, correlation/request IDs |

Link financial anomalies to reconciliation layers (collection vs settlement vs payout) — never collapse them.

---

## 4. Refund escalation

**Default:** no refunds without owner authorization. Outbound Refund API **not** implemented (M14-A).

| Stage | Action |
|-------|--------|
| L1 Support | Open case ID; gather payment reference, amount, time, org, report ID; do **not** promise refund |
| L2 Ops | Confirm Opero ledger: payment / purchase / entitlements; check provider charge status read-only |
| L3 Owner | Approve/deny refund; if approved, Korapay **dashboard** refund only; document provider refund ID |
| Entitlement | On `refund.success` / chargeback, revoke grants per `refundEntitlementRule` (`settlement-reconciliation.ts`) — **do not** leave paid capabilities active |
| Settlement note | Collection success ≠ settlement/payout proof (M14-A **UNVERIFIED** settlement) |

Published Korapay context from M14-A: minimum refund ₦100 for that rail — confirm current provider policy before promising amounts.

---

## 5. Account closure workflow

1. Open case `OPERO-SUP-…` with closure request + identity verification.  
2. Confirm no open disputes/chargebacks (**UNVERIFIED** automation — manual check).  
3. Soft-delete documents via product paths; note `retentionUntil`.  
4. Disable login / revoke sessions (owner/ops auth).  
5. Revoke active entitlements if commercially required.  
6. Hard purge: **NOT ENABLED** — schedule only after owner policy (see M15-04).  
7. Confirm to customer: data retention window + that analysis outputs are not certified advice (disclaimer).

---

## 6. Pilot onboarding checklist (ops — do not execute invites here)

- [ ] Owner authorized invitation-only cohort (M15-06)  
- [ ] `PUBLIC_REGISTRATION_ENABLED=false`, `PILOT_MODE` consistent  
- [ ] Emergencies / upload window / checkout flags match owner matrix  
- [ ] Ops token configured for invite + status endpoints  
- [ ] Customer email not already registered  
- [ ] Org slug available; invite TTL set  
- [ ] Welcome note includes financial disclaimer link  
- [ ] Support mailbox + case ID scheme ready  
- [ ] **No** live AI promise unless governor armed under separate auth  
- [ ] **No** second live payment probe without owner auth  

**This checklist is documentation only — do not send invitations while closing this gate.**

---

## 7. Support playbook (common tickets)

| Symptom | Likely cause | Agent response |
|---------|--------------|----------------|
| Cannot register | Public registration off | “Opero is invitation-only; request an invite from your Opero contact.” |
| Cannot upload | Emergency uploads disabled or window closed | Confirm flag posture; do not bypass scan/quarantine |
| Scan stuck / infected | ClamAV or malware | Quarantine retained; do not ask customer to disable scanning |
| Figures look wrong | Extraction / mapping | Guide review UI; human confirm is source of truth |
| Diagnostics empty / insufficient | Missing confirmed statements | Expected; complete review first |
| No AI narrative | Prod AI off or mock | Accurate: AI may be unavailable; not a payment bug |
| Paid but locked report | Entitlement / wrong report binding | Verify purchase fulfilment; never MANUAL-grant without ops synthetic controls + auth |
| Checkout redirected but unpaid | Abandoned or failed provider session | Re-check payment status; no fulfilment on redirect alone |
| PDF 403 | Missing `xray.pdf_download` | Point to unlock / purchase; no free bypass |
| Wants refund | Commercial dispute | Escalate per §4; no agent-initiated refund |

**Forbidden agent actions:** forge webhooks, edit payment rows, grant entitlements outside audited ops paths, enable registration, deploy, run live AI, or invent settlement confirmation.

---

## 8. Incident communications templates

Replace bracketed fields. Keep secrets out of email.

### 8.1 Acknowledge

```text
Subject: Opero support case [OPERO-SUP-YYYYMMDD-NNN]

We received your report regarding [brief issue].
Case ID: [OPERO-SUP-YYYYMMDD-NNN]
Organization: [org name / id]
We are investigating and will update you by [timeframe].
Please do not resubmit payments unless we ask you to.
```

### 8.2 Degraded service

```text
Subject: Opero service update — [OPERO-SUP-YYYYMMDD-NNN]

Opero is experiencing [uploads | checkout | reporting] degradation since [UTC time].
Customer data isolation controls remain in place.
Workaround: [none | retry after … | use read-only report view].
Next update by [UTC time].
```

### 8.3 Resolved

```text
Subject: Resolved — [OPERO-SUP-YYYYMMDD-NNN]

The issue ([brief]) was resolved at [UTC time].
Root cause (customer-safe): [one sentence].
What you should do: [nothing | re-login | re-open report …].
If anything still looks wrong, reply to this case ID.
```

### 8.4 Payment investigation (no promise)

```text
Subject: Payment review — [OPERO-SUP-YYYYMMDD-NNN]

We are reviewing payment reference [opero_…] for amount [currency amount].
Collection, settlement, and payout are separate steps; we will only confirm what we can verify.
We will not request another payment unless the prior attempt is confirmed failed.
```

---

## 9. Financial analysis disclaimer (customer-facing)

Canonical draft: web `/legal/financial-disclaimers` (title marks **Draft** / subject to legal review).

Support must reinforce:

- Opero organizes statements, extraction with human confirmation, diagnostics, and optional narrative tools.
- Outputs are for informed discussion — **not** a substitute for a licensed accountant, auditor, tax adviser, lawyer, or regulated investment advice.
- Extraction can miss or mis-map figures; diagnostics do not certify books free from fraud.
- AI narratives (when enabled) can omit nuance even with grounding constraints.
- No warranty of credit approvals, investment performance, tax positions, or regulatory outcomes.

**Legal counsel acceptance of this disclaimer text: UNVERIFIED.**

---

## 10. Gaps

- No automated external ticketing system claimed.  
- Refund execution path is dashboard/manual; entitlement revoke discipline must be followed carefully.  
- Settlement/payout confirmation for live probe still **UNVERIFIED**.  
- Production AI and open upload/checkout windows are **not** customer-ready by default.  
- Disclaimer legal sign-off **UNVERIFIED**.  
- Customer invitations **not** performed under this document.

---

## 11. Owner approvals required

1. Authorize any real pilot invitation send (see M15-06).  
2. Authorize refunds, chargeback handling, or manual entitlement changes.  
3. Authorize customer communications that admit incidents beyond template L1.  
4. Authorize counsel-reviewed disclaimer publication changes.  
5. Authorize any production flag changes affecting the customer journey.

**STOP FOR OWNER REVIEW.**
