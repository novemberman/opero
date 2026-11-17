# M15-06 — RESTRICTED PILOT READINESS (3–5 BUSINESSES)

**Date:** 2026-11-17  
**Status:** DRAFT — GO/NO-GO SCORECARD (pilot **not** activated)  
**Local workspace SHA:** `27bb347c543f425c102e128075e63d7c77b9ff80`  
**Cohort size target:** 3–5 businesses (invitation-only)

### Hard rules (non-negotiable)

- No production data mutation for this gate.
- Do **not** enable public signup, uploads, checkout, or live AI without separate owner authorization.
- No payments or refunds as part of this checklist.
- No deploy without owner auth.
- No fabricated evidence.
- **Do not activate the pilot** and **do not invite customers** while closing this documentation gate.

**STOP FOR OWNER REVIEW.**

---

## 1. Evidence table (inputs to scorecard)

| Input | Status | Source |
|-------|--------|--------|
| Invitation ops | **PASS** (code) | `PilotInvitationService` / pilot ops controllers; ops token gated |
| Public registration off | **PASS** (prod posture + code guard) | `PUBLIC_REGISTRATION_ENABLED=false` with `PILOT_MODE` in production |
| Emergencies uploads+checkout | **ON (disabled)** | Owner decides any timed open |
| `LIVE_PILOT_ENABLED` | **false** | Careful / owner-only if probe needed |
| Production AI | **OFF / ABSENT** | Must stay governed if ever armed (M15-03) |
| Live Korapay collection+fulfil | **PASS** (M14-A) | `opero_6c6ee737…` gross 100 / fee 1.61 / net 98.39 |
| Settlement batch + bank payout | **UNVERIFIED** | Settlements API 401; wallet not attributable |
| Governed live OpenAI (rehearsal) | **PASS** (M14-B6B) | Release `69e0688…`; 2/3 campaign; ~USD 0.001042 second ledger |
| Prod governor deploy ≥`69e0688` | **UNVERIFIED / NOT DONE** | Blocker for any prod AI in pilot |
| Health `/health` `/ready` `/ops/status` | **PASS** (code) | Queue depths, db/redis; prod probe re-check required at arm |
| Monitoring helpers | **PASS** (local) | `packages/shared/src/ops-monitoring.ts` P0–P3 |
| Settlement reconciliation helpers | **PASS** (local) | `packages/payments/src/settlement-reconciliation.ts` |
| Retention hard purge | **NOT ENABLED** | Dry-run only |
| Customer ops playbook | **DOCUMENTED** | M15-05 |
| Legal disclaimer counsel sign-off | **UNVERIFIED** | Draft page exists |
| This pilot activated | **NO** | Explicit |

---

## 2. Feature-flag matrix (restricted pilot)

| Flag / control | Restricted pilot default | Owner may carefully set | Forbidden without new auth |
|----------------|--------------------------|-------------------------|----------------------------|
| `PUBLIC_REGISTRATION_ENABLED` | **`false`** | — | **`true`** |
| `PILOT_MODE` | **`true`** (prod) | — | Inconsistent with registration |
| `EMERGENCY_DISABLE_UPLOADS` | **`true`** (safe) | Timed `false` + `PILOT_UPLOAD_*` allowlist | Open uploads to all orgs |
| `EMERGENCY_DISABLE_CHECKOUT` | **`true`** (safe) | Timed `false` for entitled checkout only | Public catalog unlock |
| `LIVE_PILOT_ENABLED` | **`false`** | Single-org probe with caps | Unbounded live probe |
| `LIVE_PILOT_MAX_SUCCESSES` | ≤ configured max (code default 1) | Explicit raise ≤10 | Unlimited |
| `AI_PROVIDER` | **`mock`** | `openai` only with acceptance mode | Ungoverned openai |
| `AI_ACCEPTANCE_MODE` | **`false`** | `true` + allowlist + caps | Mode off with openai |
| Synthetic entitlement issuance | **OFF** | Audited ops dual-token only | Silent MANUAL grants |
| Hard retention purge execute | **OFF** | — | Enable without policy |

**Owner decides** emergency upload/checkout windows. Document start/stop UTC times in the daily checklist when opened.

---

## 3. Cohort criteria (3–5 businesses)

| Criterion | Requirement |
|-----------|-------------|
| Count | Minimum 3, maximum 5 active pilot orgs |
| Channel | Invitation-only; no public signup |
| Profile | Real businesses willing to use **synthetic or non-sensitive** statements first if AI/uploads risk is high |
| Owner contact | Named business owner + Opero OWNER user |
| Geography / payments | Able to complete Korapay checkout if commercial path included (NGN) |
| Expectations | Signed acknowledgment of financial disclaimer (draft) — counsel **UNVERIFIED** |
| Data sensitivity | Prefer non-production-critical books; no obligation to upload highly sensitive data |
| Support | Agree to case-ID process (M15-05) |
| Exclusion | Anyone requiring public registration, ungated AI, or guaranteed settlement timing |

---

## 4. Daily checklist (while pilot would be active)

Run once daily UTC; record PASS/FAIL/UNVERIFIED — **do not fabricate PASS**.

| # | Check |
|---|-------|
| 1 | API `/health` + `/ready` 200; note version/SHA (digest if available) |
| 2 | Worker processing; queue depths via `/ops/status` (auth) not alarming |
| 3 | ClamAV reachable if uploads window open |
| 4 | Flag matrix matches owner authorization (registration still false) |
| 5 | Emergencies / LIVE_PILOT / AI flags match intended window |
| 6 | No unexpected privilege changes or cross-tenant alerts |
| 7 | Payment anomalies: unmatched charges, duplicate fulfilment (P0) |
| 8 | Settlement backlog: keep collection vs settlement vs payout distinct; do not mark settlement PASS without batch proof |
| 9 | AI: if mock, confirm no live spend; if armed, ledger vs caps |
| 10 | Open support cases updated; no silent entitlement grants |
| 11 | Backup/PITR posture glance — if not checked, mark **UNVERIFIED** |
| 12 | Cohort count still ≤5 invites accepted |

---

## 5. Acceptance metrics (listed for owner)

Pilot may be considered **successful** only if metrics are evidenced:

| Metric | Target |
|--------|--------|
| Invited orgs onboarded | 3–5 with OWNER login |
| Unauthorized public registrations | **0** |
| Cross-tenant access incidents | **0** |
| Upload→scan→extract→review completed | ≥1 successful path per active org (when uploads authorized) |
| Diagnostics reproducible | Non-crash; insufficient-data allowed when earned |
| Checkout→webhook→entitlement | If payments in scope: fulfilled entitlements match paid reports; **0** duplicate fulfilments |
| Settlement confirmation | Collection may PASS while settlement/payout remain **UNVERIFIED** — do not redefine success to hide this |
| AI (if in scope) | Only governed calls; spend ≤ attested cap; shutdown restored |
| P0 incidents open >24h | **0** without owner waiver |
| Customer refunds | **0** unapproved |
| Support case hygiene | Every issue has `OPERO-SUP-…` ID |
| Disclaimer acknowledgment | Collected (legal review still **UNVERIFIED**) |

---

## 6. Exit criteria

| Exit type | When |
|-----------|------|
| **Successful exit** | Acceptance metrics met; flags restored to safe defaults; cohort thanked; no open P0 |
| **Scheduled exit** | Calendar end date reached; windows closed even if metrics partial |
| **Hard exit / rollback** | Any rollback trigger (§7) |
| **Commercial expansion** | **Out of scope** — requires separate public-launch readiness (still NO-GO per commercial docs) |

Safe defaults on exit: emergencies disable uploads+checkout **true**; `LIVE_PILOT_ENABLED=false`; AI mock + acceptance false; registration false; synthetic issuance off.

---

## 7. Rollback triggers

Immediate restore of safe defaults (§2) if:

| Trigger | Severity |
|---------|----------|
| Public registration found enabled | P0 |
| Cross-tenant data exposure suspected | P0 |
| Payment fulfilment mismatch / duplicate grant | P0 |
| Ungoverned live AI call | P0 |
| AI budget breach | P0 |
| Emergency flags flipped without owner auth | P0 |
| ClamAV down with uploads open | P1 → close uploads |
| `/ready` failing sustained | P1 → pause pilot traffic |
| Cohort exceeds 5 orgs | P1 → stop invites |
| Legal/regulatory objection | P0 → hard exit |

No deploy/rollback of images without owner auth (M15-03 image guidance).

---

## 8. GO / NO-GO scorecard

Scoring: **GO** only if all **Must-GO** rows are GO. UNVERIFIED on a Must-GO row ⇒ **NO-GO**.

| # | Criterion | Class | Score now |
|---|-----------|-------|-----------|
| 1 | Invitation-only controls in code + registration off | Must-GO | **GO** |
| 2 | Support playbook + case IDs documented | Must-GO | **GO** |
| 3 | Tenant isolation / RBAC historically accepted (M8) | Must-GO | **GO** |
| 4 | Upload malware path exists (ClamAV + quarantine) | Must-GO | **GO** (code); prod window still gated |
| 5 | Live payment collection+fulfil evidenced once | Should-GO | **GO** (M14-A) |
| 6 | Settlement batch + bank payout verified | Should-GO | **NO-GO / UNVERIFIED** |
| 7 | Monitoring alert rules exist | Should-GO | **GO** (code); external routing **UNVERIFIED** |
| 8 | Prod AI governor deployed if AI in pilot scope | Must-GO **if AI included** | **NO-GO** (not deployed; AI should stay out of scope) |
| 9 | PITR/backup currently attested | Should-GO | **UNVERIFIED** |
| 10 | Hard purge policy complete | Nice-to-have | **NO-GO** (dry-run only) |
| 11 | Legal counsel disclaimer sign-off | Should-GO | **UNVERIFIED** |
| 12 | Owner written authorization to activate 3–5 invites | Must-GO | **NO-GO** (not issued / not claimed) |
| 13 | Owner authorization for upload/checkout windows | Must-GO | **NO-GO** (not claimed) |
| 14 | Fabrication-free evidence pack ready | Must-GO | **GO** (docs M14/M15) |

### Overall recommendation

**NO-GO to activate** the 3–5 business pilot today.

Rationale (concise):

- Must-GO owner authorizations for invites and traffic windows are **absent**.  
- Settlement/payout remains **UNVERIFIED**.  
- Production AI governor deploy is **not done** — keep AI **out of pilot scope** or finish M15-03 first.  
- Current Railway backup/PITR attestation is **UNVERIFIED** for this snapshot.  
- Documentation and code controls are sufficient to *plan* a pilot, not to claim it live.

---

## 9. Gaps

- Pilot not activated; no customer invitations sent under this gate.  
- Settlement/payout **UNVERIFIED** (M14-A).  
- Prod AI safety deploy prerequisites incomplete (M15-03).  
- Backup/PITR current settings **UNVERIFIED** (M15-04).  
- External alert routing **UNVERIFIED**.  
- Legal sign-off **UNVERIFIED**.  
- APP_VERSION stamp may drift — use digest + Git SHA at arm time.

---

## 10. Owner approvals required

1. Written **AUTHORIZE OPERO M15 RESTRICTED PILOT** naming cohort size (3–5), start/end, and flag matrix.  
2. Separate auth for any upload window, checkout window, `LIVE_PILOT_*`, or AI arm.  
3. Accept or waive settlement **UNVERIFIED** risk in writing if payments are in scope.  
4. Confirm backup/PITR or accept **UNVERIFIED**.  
5. Authorize each invitation send (or a bounded invite batch list).  
6. Authorize hard exit / rollback if triggers fire.

**Do not activate pilot without the above.**

**STOP FOR OWNER REVIEW.**
