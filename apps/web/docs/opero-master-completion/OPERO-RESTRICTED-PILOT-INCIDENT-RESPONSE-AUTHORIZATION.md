# Opero — Restricted Pilot Incident-Response Authorization Record

**Date:** 2026-11-19T14:39Z  
**Status:** **BACKUP RAILWAY RECOVERY PASS · REACHABILITY PASS · PROJECT MEMBER (Can Edit) ACTIVE · REHEARSAL PASS · REVOCATION READY · PILOT ACTIVATION NO-GO**  
**Scope:** Restricted, non-transactional pilot only.  
**Classification:** Includes production privileged-access authorization prep.

**STOP FOR OWNER REVIEW.**  
Independent Railway GraphQL verification shows **Paul Isikwei** (`paulisikwei@gmail.com`, display `paul isikwei (iPaul)`) is an active **`opero` project member** with role **`MEMBER`** (UI **Can Edit**). Membership is **project-scoped only** (not a workspace member; not on other workspace projects). Owner-provided screenshot (Can Edit on `opero`) recorded and corroborated. Non-production recovery rehearsal on environment **`korapay-rehearsal`** **PASS** (`--skip-deploys`). Revocation capability **PASS** (`projectMemberRemove`; operator **Chijioke Odenigbo**; deadline **30 Nov 2026 09:00 WAT** — revoke **not** executed now). Reachability **PASS** (held). Paul’s Opero app role **ANALYST** preserved. Production emergencies **held**. No production config mutations · no production restore test · no deployments · no invitations · no upload/checkout/AI/email-queue/pilot activation under this gate. Companion: `OPERO-BACKUP-RAILWAY-ACCESS-AND-RECOVERY-ACCEPTANCE.md`.

Companions: `OPERO-PILOT-ACCOUNT-INVITATION-ROLLBACK-READINESS.md` · `OPERO-RESTRICTED-PILOT-UPLOAD-ARM-RESTORE-RUNBOOK.md` · `OPERO-FINAL-RESTRICTED-PILOT-OWNER-SIGN-OFF-RECORD.md` · `OPERO-FINAL-PILOT-AUTHORIZATION-PACK.md`

---

## Audit trail (preserved)

| Timestamp (UTC) | Event | Disposition |
|-----------------|-------|-------------|
| 2026-11-19T03:23Z | Primary responsibility on `mailbiggerdee@gmail.com`; Mark Dee backup nominated | Prior |
| 2026-11-19T03:30Z | Primary **Chijioke Odenigbo** confirmed; Mark Dee = same person | **CONFIRMED** / yahoo backup **INVALID** |
| 2026-11-19T03:35Z | Backup **Paul Isikwei** nominated; window 23–30 Nov **OWNER APPROVED** | Nomination **RECORDED**; verify incomplete |
| 2026-11-19T03:40Z | Final backup recovery readiness prep (Railway RBAC + auth phrases + evidence bar) | **PREPARED · NOT EXECUTED** |
| 2026-11-19T03:43Z | Temporary Railway backup recovery access authorization pack | **PREPARED — NOT APPROVED FOR EXECUTION** |
| 2026-11-19T06:43Z | Owner confirmation: Paul accepted independent backup appointment | Acceptance **OWNER-CONFIRMED**; signed evidence **PENDING**; Railway account/MFA/reachability **UNVERIFIED**; grant **NOT GRANTED** |
| 2026-11-19T14:05Z | Owner confirmation: Railway account created + MFA enabled for Paul | Account/MFA **OWNER-CONFIRMED**; independent Railway evidence **PENDING**; reachability **UNVERIFIED**; grant **NOT GRANTED** |
| 2026-11-19T14:10Z | Authorized backup contact reachability probe (1 message) | Provider **DELIVERED** `01a1f425-…`; correlation `opero-backup-ack-20261119T1410Z`; BullMQ **not resumed** |
| 2026-11-19T14:20Z | Final backup acknowledgement verification (read-only) | Inbound `fa85787b-…` from `paulisikwei@gmail.com`; SPF/DKIM/DMARC **pass**; availability ack **PASS**; reachability **PASS** |
| 2026-11-19T14:39Z | Final backup Railway access + recovery acceptance | Project MEMBER/Can Edit on `opero` **PASS**; scope **PASS**; korapay-rehearsal restore **PASS**; revocation readiness **PASS**; IR recovery **PASS**; pilot **NO-GO** |

---

## A. Approved personnel (held)

| Role | Identity | Status |
|------|----------|--------|
| Primary rollback | **Chijioke Odenigbo** · Railway `mailbiggerdee@gmail.com` | Responsibility **ACCEPTED** · technical access **VERIFIED** · prod rollback **NOT PERFORMED** |
| Independent backup | **Paul Isikwei** · `paulisikwei@gmail.com` | Independence **VERIFIED** · acceptance **OWNER-CONFIRMED** · reachability **PASS** · Railway project access **ACTIVE** (`MEMBER` / Can Edit on `opero`) · MFA **OWNER-CONFIRMED ENABLED** · signed evidence **PENDING** |
| Pilot app role (Paul) | **ANALYST** | **Preserved unchanged** — does **not** grant Railway/env restore |
| Railway permission (Paul) | **Project MEMBER / Can Edit** · `opero` only | **REVOKED** — 2026-11-29T07:40:35Z · `OPERO-PAUL-RAILWAY-REVOKE-ACCEPTANCE.md` |

---

## B. Backup verification status (held)

| Dimension | Result |
|-----------|--------|
| Nomination | **RECORDED** |
| Independence | **VERIFIED** |
| Acceptance (owner confirmation) | **OWNER-CONFIRMED** |
| Signed acceptance evidence (independently retained) | **PENDING** |
| Railway account (owner confirmation) | **OWNER-CONFIRMED CREATED** |
| Railway account (independent evidence) | **PASS** — GraphQL project member `f9c9afd4-…` on `opero` |
| MFA (owner confirmation) | **OWNER-CONFIRMED ENABLED** |
| MFA (independent GraphQL 2FA for other user) | **UNAVAILABLE** (API limitation; owner confirmation held) |
| Reachability / acknowledgement | **PASS** |
| Railway project permission | **REVOKED** — removed 2026-11-29T07:40:35Z (`MEMBER` / Can Edit was on `opero` only) |
| Non-prod recovery rehearsal | **PASS** — `korapay-rehearsal` · `--skip-deploys` |
| Access revocation readiness | **PASS** → **EXECUTED PASS** — 2026-11-29T07:40:35Z · `OPERO-PAUL-RAILWAY-REVOKE-ACCEPTANCE.md` |
| Pilot activation | **NO-GO** |

### B.1 Owner confirmation vs independently retained / Railway evidence

| Layer | Meaning | Status |
|-------|---------|--------|
| **Owner confirmation — acceptance** | Owner states Paul has accepted appointment as independent backup incident responder | **OWNER-CONFIRMED** (2026-11-19T06:43Z; held) |
| **Owner confirmation — Railway account** | Owner states Railway account for `paulisikwei@gmail.com` has been **created** | **OWNER-CONFIRMED CREATED** (2026-11-19T14:05Z) |
| **Owner confirmation — MFA** | Owner states MFA on that Railway account is **enabled** | **OWNER-CONFIRMED ENABLED** (2026-11-19T14:05Z) |
| **Independently retained acceptance evidence** | Paul’s own signed/returned statement (or equivalent signed owner-channel artifact attributable to Paul) matching §I.7 / §K.7 | **PENDING** (optional residual; owner confirmation + reachability PASS held) |
| **Independent Railway membership evidence** | Read-only Railway `project.members` / owner screenshot corroborated | **PASS** — `MEMBER` / Can Edit on `opero` (2026-11-19T14:39Z) |
| **Independent MFA GraphQL attestation** | 2FA fields for non-self users | **UNAVAILABLE**; MFA remains **OWNER-CONFIRMED ENABLED** |

Owner confirmation **does not** substitute for independently retained signed evidence. Membership is independently evidenced; MFA GraphQL for others remains unavailable.

### B.2 Railway account / MFA — prior independent read-only probe (preserved, 2026-11-19T06:43Z)

| Check | Evidence | Result |
|-------|----------|--------|
| Project `opero` project-members list | GraphQL `project.members` → **empty** (no `paulisikwei@gmail.com`) | Not a project member |
| Workspace members for project | `projectWorkspaceMembers` → only `mailbiggerdee@gmail.com` | Paul **absent** |
| Workspace `novemberman's Projects` members | `workspace.members` → only primary admin | Paul **absent** |
| User-by-email existence API | No read-only Railway GraphQL lookup without invite mutation | Cannot prove account exists without grant/invite |
| Paul’s MFA | 2FA member fields only visible for existing members; `twoFactorInfo` is self-only | Independent check **PENDING** / prior probe **could not verify** |

**Independent Railway account / membership evidence (updated 2026-11-19T14:39Z):** **PASS** — `project.members` lists Paul as `MEMBER` on `opero` only.  
**Prior 06:43Z empty-members probe:** superseded (historical audit preserved above).  
**Independent MFA GraphQL attestation:** **UNAVAILABLE** for non-self users; MFA remains **OWNER-CONFIRMED ENABLED**.  
**Recovery permission:** **ACTIVE** (project MEMBER / Can Edit on `opero`).

### B.3 Owner confirmation — Railway account created + MFA enabled (2026-11-19T14:05Z)

| Field | Recorded value |
|-------|----------------|
| Backup | **Paul Isikwei** |
| Email | `paulisikwei@gmail.com` |
| Railway account | **Owner-confirmed created** |
| MFA | **Owner-confirmed enabled** |
| Backup acceptance | **Owner-confirmed** (held from 2026-11-19T06:43Z) |
| Opero application role | **ANALYST** — preserved unchanged |
| Railway permission | **Project MEMBER / Can Edit**, `opero` project only — **ACTIVE** |

**Classification rule (held):** These are **owner attestations**. They are **not** independently verified Railway evidence and must not be labeled **VERIFIED** in IR PASS criteria.

---

## I. Final backup recovery readiness (prepared · not executed)

### I.1 Railway available access roles (docs-verified)

**Project-scoped members** ([Project Members](https://docs.railway.com/projects/project-members)):

| Role | Can view env vars | Can modify env vars | Can deploy/restart | Destructive (delete service/project) | Notes |
|------|-------------------|--------------------|--------------------|--------------------------------------|-------|
| **Owner** | Yes | Yes | Yes | Yes | Full project admin; usage billed to project owner |
| **Editor** | Yes | Yes | Yes | **No** | Can change settings; can invite Editor/Viewer |
| **Viewer** | **No** | **No** | **No** | No | Read-only; **insufficient** for restore |

**Workspace-scoped members** ([Workspaces](https://docs.railway.com/projects/workspaces)) — workspace `novemberman's Projects` contains **many** projects beyond Opero:

| Role | Variable modify | Billing | All workspace projects | Notes |
|------|-----------------|---------|------------------------|-------|
| **Admin** | Yes | Yes | Yes | Excessive |
| **Member** | Yes | No | **Yes (all projects)** | Excessive blast radius |
| **Deployer** | **No** | No | View + GitHub deploy | **Insufficient** for `variable set` |

### I.2 Minimum permissions to restore + verify health

**Restore (must):**

1. Set `EMERGENCY_DISABLE_UPLOADS=true` on production API service `opero-prd-api` (and worker if that service mirrors the flag).  
2. Set `PILOT_UPLOAD_ENABLED=false`.  
3. Apply runtime if env pickup requires it (`railway restart` / redeploy of affected service(s)).  
4. Optionally clear `PILOT_UPLOAD_ORG_ID` / `PILOT_UPLOAD_EXPIRES_AT` per runbook.

**Verify health (minimum):**

- Public: `GET` API `/api/v1/health` and `/api/v1/ready` → ok/ready.  
- Prefer: `/ops/status` (or equivalent) shows uploads emergency on / pilot window closed — may require existing ops token held by primary; if Paul lacks ops token, health/ready + failed upload probe under separate authorize is alternate proof.  
- Confirm checkout remains disabled; do not resume email queue; do not enable AI.

**Minimum Railway recovery permission (preferred):**

> **Project member `Editor` on project `opero` only**  
> Environment: `production`  
> Services in scope for emergency flips: `opero-prd-api` (required); `opero-prd-worker` if emergency/pilot vars are mirrored there.

**Not sufficient:** Project `Viewer`; Workspace `Deployer`; Opero app **ANALYST**.

**Not preferred:** Workspace `Member` or `Admin` (see §I.3–I.4).

### I.3 Restricted recovery role availability

| Question | Answer |
|----------|--------|
| Does Railway offer a role limited to “set one env var + restart one service”? | **No** — no variable-scoped or emergency-only role |
| Least-privilege role that can still restore? | **Project Editor on `opero` only** |
| Avoids other projects? | **Yes**, if invited as **project member**, **not** workspace Member/Admin |
| Avoids billing? | **Yes** for project Editor (billing remains with project/workspace owner; workspace Admin billing access avoided) |
| Still exposes more than emergency flag? | **Yes** — see §I.4 |

### I.4 Security implications (if Project Editor on `opero`) — **preserved excess-privilege risk**

Paul would be able to:

- Read **all** production environment variables / secrets on Opero services.  
- Modify **any** variable (not only emergency/pilot flags).  
- Create deployments / change project settings.  
- Invite additional Editor/Viewer members to the Opero project.  
- Access Opero logs, metrics, volumes, buckets within the project per Editor capabilities.

Paul would **not** (as project Editor, not Owner):

- Delete services or delete the project (per Railway project-member docs).

Paul must **not** be granted:

- Workspace **Admin** (billing + all projects + member admin).  
- Workspace **Member** (variable control across **all** workspace projects: postmail, FindMyFun, etc.).

**Residual risk:** Project Editor is broader than ideal least privilege; accept only for restricted-pilot duration with revoke-after-window requirement, or use an alternative (§I.5). **This excess-privilege risk remains explicitly documented and requires owner acceptance in the grant phrase before any grant.**

### I.5 Alternative recovery arrangements (if Editor grant refused)

| Option | Description | Status |
|--------|-------------|--------|
| **A. Project Editor (preferred)** | Paul Editor on `opero` only; revoke after pilot | Prepared below — **not granted** |
| **B. Primary-executed break-glass** | Paul detects/escalates; only Chijioke executes Railway restore; dual-control phone/Signal + recorded ack | Viable if Paul never gets Railway; backup is **coordination-only** — must be explicitly owner-approved as “independently operable” |
| **C. Shared break-glass credential** | Shared login/token | **Rejected** — attribution and revoke unsafe |
| **D. Custom emergency webhook/runbook automation** | New engineering to flip flag via controlled path | **Not available**; would be a new milestone — out of scope |

If Option A is not authorized, owner must explicitly approve Option B (or another tested arrangement) before IR can PASS.

### I.6 Prepared owner authorization — minimum Railway access (project-scoped Editor)

**Not issued. Do not execute until owner pastes the phrase.**

```text
AUTHORIZE OPERO BACKUP RAILWAY RECOVERY ACCESS
backup_name=Paul Isikwei
backup_email=paulisikwei@gmail.com
railway_scope=project_opero_only
railway_role=Editor
environments=production
services_in_scope=opero-prd-api[,opero-prd-worker_if_mirrored]
purpose=emergency_restore_EMERGENCY_DISABLE_UPLOADS_and_clear_pilot_window
forbid_workspace_Member_or_Admin=true
forbid_other_projects=true
preserve_opero_app_role=ANALYST
excess_privilege_risk=ACCEPTED
revoke_after=2026-11-30T08:00:00.000Z
revocation_deadline_wat=2026-11-30T09:00:00+01:00
```

**Post-grant checklist (future execution only):** Paul accepts Railway invite → `railway login` / dashboard access confirmed → read-only `whoami` + project list shows `opero` only among Opero recovery targets → **no** production variable changes until rehearsal/authorize.

### I.7 Prepared backup-responsibility acceptance statement (for Paul)

Paul must return the following (or equivalent signed owner channel). **Owner confirmation ≠ independently retained signed evidence.**

```text
I, Paul Isikwei (paulisikwei@gmail.com), accept backup incident-response
responsibility for the Opero restricted pilot window
2026-11-23T08:00:00.000Z → 2026-11-30T08:00:00.000Z.

I confirm I am not Chijioke Odenigbo / Mark Dee.
I will monitor paulisikwei@gmail.com during the window.
I will follow OPERO-RESTRICTED-PILOT-UPLOAD-ARM-RESTORE-RUNBOOK.md:
  1) EMERGENCY_DISABLE_UPLOADS=true first
  2) PILOT_UPLOAD_ENABLED=false
  3) verify runtime health
I will not enable checkout, AI, email queue, or uploads.
I understand Opero ANALYST does not grant Railway access.
Availability: I am reachable for the full seven-day window.
Signed: ________________  Date (UTC): ________________
```

**Current filing:** Owner confirmation recorded · signed statement artifact **PENDING**.

### I.8 Authorized email-reachability and acknowledgement procedure (**PASS**)

**Owner authorize received:** `AUTHORIZE OPERO BACKUP CONTACT REACHABILITY TEST` (maps to prepared probe phrase).

```text
AUTHORIZE OPERO BACKUP CONTACT REACHABILITY PROBE
to=paulisikwei@gmail.com
from=Opero <notifications@opero.africa>
purpose=backup_IR_ack_only
max_messages=1
```

**Execution (2026-11-19T14:10Z) + ack verification (2026-11-19T14:20Z):**

| Step | Result |
|------|--------|
| 1. Send one controlled message | **DONE** — correlation `opero-backup-ack-20261119T1410Z` |
| Mechanism | Provider-direct Resend `POST /emails` — **BullMQ email queue not resumed** |
| Provider message ID | `01a1f425-09b7-7271-af61-ee17a4e80d00` |
| Provider `last_event` | **`delivered`** |
| 2. Paul replies | **DONE** — receiving id `fa85787b-ebe7-4ad2-a35b-504ffe428fce` · from `paulisikwei@gmail.com` · SPF/DKIM/DMARC **pass** |
| 3. Record ack timestamp | **DONE** — header `Date` `2026-11-19T14:16:52.000Z` · receiving `created_at` `2026-11-19T14:17:06.242Z` |
| 4. No queue resume / invites / alias probes / extra sends | **Held** |

**Ack substance:** New reply prose — “Thanks for your mail.I am very much available at your most convenient time.”  
**Correlation placement:** Present in `Re:` subject and quoted original thread; **not** retyped in new reply prose. Accepted on authenticated sender + thread match + availability (no second message demanded).

**Evidence companion:** `OPERO-BACKUP-CONTACT-REACHABILITY-TEST-ACCEPTANCE.md`

**Current status:** **REACHABILITY PASS** · contact suitable for pilot escalation messaging (does **not** grant Railway access).

### I.9 Non-production restoration rehearsal (**PASS · 2026-11-19T14:39Z**)

**Goal:** Prove restore path **without** production mutation.

| Step | Action | Result |
|------|--------|--------|
| 1 | Non-prod target | **`opero` / `korapay-rehearsal`** |
| 2 | Restore order on `opero-api` + `opero-worker` | `EMERGENCY_DISABLE_UPLOADS=true` then `PILOT_UPLOAD_ENABLED=false` |
| 3 | Deployments | **`--skip-deploys`** |
| 4 | Operator | Primary **Chijioke Odenigbo** (path available to project MEMBER / Can Edit) |
| 5 | Read-back | api/worker emergency uploads **true**, pilot upload **false** |
| 6 | Production unchanged | spot-check **PASS** |

**Status:** **PASS**.  
**Production restoration test: NOT PERFORMED** (forbidden).

### I.10 Evidence required for backup recovery readiness PASS

All of the following must be true:

| # | Evidence | Current |
|---|----------|---------|
| 1 | Independence VERIFIED | **PASS** (held) |
| 2 | Acceptance OWNER-CONFIRMED | **PASS** (held) |
| 2b | Independently retained signed acceptance (§I.7 / §K.7) | **PENDING** |
| 3 | Reachability probe PASS (§I.8) | **PASS** |
| 4a | Railway account owner-confirmed created | **OWNER-CONFIRMED CREATED** |
| 4b | Railway account / membership independently evidenced | **PASS** — GraphQL `MEMBER` on `opero` |
| 5a | MFA owner-confirmed enabled | **OWNER-CONFIRMED ENABLED** |
| 5b | MFA independently evidenced where supported | **UNAVAILABLE** via GraphQL for other users — owner confirmation held |
| 6 | Railway Project Editor / MEMBER on `opero` | **ACTIVE** (`MEMBER` / Can Edit) |
| 7 | Non-prod restore path demonstrated | **PASS** — §I.9 |
| 8 | Availability / reachability | **PASS** — §I.8 |
| 9 | Handover + stop thresholds | **PASS** for recovery ops (signed long-form artifact still optional/PENDING) |
| 10 | Access revocation readiness | **PASS** — capability + operator + deadline; revoke deferred to window end |
| 11 | Opero ANALYST unchanged; prod safety controls unchanged; no prod restore | **Held** |

**Backup Railway recovery / incident-response recovery gate: PASS.**  
Residual only: optional signed acceptance artifact; MFA GraphQL limitation; actual revoke by deadline.

---

## J. Production safety controls (preserved)

| Control | Required | Held |
|---------|----------|------|
| `EMERGENCY_DISABLE_UPLOADS` | `true` | **Yes** (read-only) |
| Checkout emergency | Disabled | **Yes** |
| AI | Disabled | **Yes** |
| Public registration | Off | **Yes** |
| Email queue | Paused | **Yes** |
| Pilot / uploads arm | Off | **Yes** |
| Paul ANALYST | Unchanged | **Yes** |
| Railway MEMBER / Can Edit on `opero` | Active | **Yes** — revoke by **2026-11-30 09:00 WAT** |

---

## K. Temporary Railway backup recovery access authorization

**Status:** **ACTIVE — PROJECT-SCOPED MEMBER / CAN EDIT ON `opero` · REVOKE BY DEADLINE**  
**Classification:** Production privileged-access authorization

### K.1 Authorized purpose

Temporary, **project-scoped** Railway recovery access for an independent backup responder during the seven-day Opero restricted pilot.

**Sole operational purpose:** enable emergency restoration of the production upload restriction (`EMERGENCY_DISABLE_UPLOADS=true`) and verification of service recovery when the primary operator is unavailable.

### K.2 Personnel

| Role | Identity |
|------|----------|
| Primary rollback operator | **Chijioke Odenigbo** |
| Primary Railway identity | `mailbiggerdee@gmail.com` |
| Independent backup | **Paul Isikwei** |
| Backup Railway identity | `paulisikwei@gmail.com` · display `paul isikwei (iPaul)` |
| Pilot application role | **ANALYST** — unchanged |

### K.3 Access scope (**active**)

| Field | Value |
|-------|-------|
| Railway project | `opero` (`bf175737-…`) |
| GraphQL role | **`MEMBER`** (UI **Can Edit** / Project Editor capability) |
| Member id | `f9c9afd4-90f5-4822-b0a4-984b48b96710` |
| Workspace role | **None** (not a workspace member) |
| Other projects | **None** |

**Forbidden (held):**

- Workspace-wide Member, Admin, or Owner permissions — **not granted**  
- Access to unrelated Railway projects — **not present**  
- Sharing primary operator credentials — **not done**  

**Grant status:** **ACTIVE**.

### K.4 Privilege exposure (owner must acknowledge before grant) — **preserved**

Railway Project Editor is **not** an emergency-only role. Excess privileges may include:

- Reading production environment secrets  
- Modifying production configuration  
- Changing or initiating deployments  
- Accessing sensitive service settings  
- Inviting additional project Editors  

If Railway cannot enforce a narrower scope, this excess privilege remains an **explicitly documented risk** requiring **separate owner approval** before any grant.

### K.5 Mandatory pre-grant conditions

All must be satisfied **before** access can be granted:

| # | Condition | Current |
|---|-----------|---------|
| 1 | Paul accepts backup responsibility | **OWNER-CONFIRMED**; signed artifact optional/PENDING |
| 2 | Railway account identity `paulisikwei@gmail.com` | **PASS** — GraphQL membership |
| 3 | MFA enabled | **OWNER-CONFIRMED ENABLED** (GraphQL 2FA for others unavailable) |
| 4 | Direct communication channel verified | **PASS** |
| 5 | Paul acknowledges test notification | **PASS** |
| 6 | Availability | **PASS** (reachability ack) |
| 7 | Exact project + permission | **ACTIVE** — `opero` · `MEMBER` / Can Edit |
| 8 | Secrets/configuration exposure risk | **Documented** (excess privilege residual held) |
| 9 | Access-expiry + revocation operator | **PASS** — Chijioke · deadline 30 Nov 09:00 WAT |
| 10 | Recovery rehearsal | **PASS** — §I.9 / §K.9 |
| 11 | Access revocation readiness | **PASS** — capability verified; revoke deferred |

### K.6 Approved pilot window (held) · access-revocation deadline

| Bound | WAT | UTC |
|-------|-----|-----|
| Start | 23 November 2026, 09:00 WAT | `2026-11-23T08:00:00.000Z` |
| End | 30 November 2026, 09:00 WAT | `2026-11-30T08:00:00.000Z` |

- Grant access only as close to activation as operationally practical.  
- **Access-revocation deadline (preserved):** **30 November 2026, 09:00 WAT** (`2026-11-30T08:00:00.000Z`), subject to any approved pilot-window revision.  
- If pilot postponed → revise and **reapprove** access window.  
- Railway has **no** documented automatic project-access expiry → a **named operator** must perform and verify **manual revocation**.

### K.7 Backup acceptance + owner-confirmed account/MFA

**Owner confirmation — acceptance (2026-11-19T06:43Z, held):** Paul Isikwei has accepted appointment as independent backup incident responder for the Opero restricted pilot. Contact: `paulisikwei@gmail.com`. Primary rollback operator: Chijioke Odenigbo. Railway project: `opero`. Proposed backup permission: Project Editor — project-scoped only.

**Owner confirmation — Railway account / MFA (2026-11-19T14:05Z):**

| Field | Owner-confirmed value |
|-------|----------------------|
| Backup | Paul Isikwei |
| Email | `paulisikwei@gmail.com` |
| Railway account | **Created** |
| MFA | **Enabled** |
| Backup acceptance | **Owner-confirmed** |

**Do not represent** the above owner confirmations as independently verified Railway evidence.

Paul should still explicitly acknowledge (for independently retained evidence):

> I, Paul Isikwei, accept appointment as independent backup incident responder for the Opero restricted pilot. I understand that temporary Railway Project Editor access provides privileged production capabilities and may expose sensitive configuration and secrets.
>
> I agree to use the access exclusively for authorized incident-response activities, maintain account security, protect confidential information, avoid unauthorized changes, and participate in the approved recovery rehearsal.
>
> I agree to remain reachable during the approved pilot window and acknowledge that my access will be revoked when the pilot ends or earlier if required.

| Evidence layer | Status |
|----------------|--------|
| Owner confirmation of acceptance | **OWNER-CONFIRMED** |
| Owner confirmation of Railway account created | **OWNER-CONFIRMED CREATED** |
| Owner confirmation of MFA enabled | **OWNER-CONFIRMED ENABLED** |
| Independently retained signed acceptance | **PENDING** |
| Independent Railway account / MFA evidence | **PENDING** |

### K.8 Reachability verification (**PASS**)

Controlled verification to `paulisikwei@gmail.com` **authorized, executed, and acknowledged**.

| Evidence | Status |
|----------|--------|
| Test delivery (provider) | **DELIVERED** — `01a1f425-09b7-7271-af61-ee17a4e80d00` · correlation `opero-backup-ack-20261119T1410Z` |
| Recipient acknowledgement | **PASS** — inbound `fa85787b-ebe7-4ad2-a35b-504ffe428fce` · SPF/DKIM/DMARC **pass** |
| Acknowledgement timestamp | `2026-11-19T14:16:52.000Z` (header) / `2026-11-19T14:17:06.242Z` (receiving) |
| Confirmed suitable for pilot escalation | **Yes** (messaging channel only) |
| Availability commitment | **PASS** — “I am very much available at your most convenient time.” |

**Current:** **PASS**. No additional acknowledgement message required.

### K.9 Recovery rehearsal (**PASS · non-production**)

Executed 2026-11-19T14:39Z on `korapay-rehearsal` with `--skip-deploys`:

1. Project MEMBER access evidenced  
2. `opero` project access confirmed  
3. Emergency upload control identified  
4. Restore order applied on rehearsal api/worker  
5. Variable read-back verified  
6. Production spot-check unchanged  
7. Checkout emergency / registration / live pilot / AI absence held on production  

**Status:** **PASS**. Production restore **not** performed.

### K.10 Access revocation

Revoke temporary project access at the earliest of: pilot expiry; pilot cancellation; security incident; withdrawal of backup responsibility; owner-directed termination.

**Preserved deadline:** **30 November 2026, 09:00 WAT** (`2026-11-30T08:00:00.000Z`).  
**Responsible operator:** **Chijioke Odenigbo** · `mailbiggerdee@gmail.com` (workspace ADMIN).  
**Mechanism:** Railway `projectMemberRemove` (capability verified; **not executed now**).

**Record at revoke time:** revocation timestamp; operator; Railway membership removal evidence; confirmation `project.members` no longer lists Paul; review of privileged actions during the access period.

If compromise or unauthorized disclosure is suspected → review exposed secrets and **rotate** credentials.

### K.11 Required future authorization phrase

```text
AUTHORIZE OPERO BACKUP RAILWAY RECOVERY ACCESS
backup_name=Paul Isikwei
backup_email=paulisikwei@gmail.com
railway_project=opero
railway_role=Project Editor
access_window_start=2026-11-23T08:00:00.000Z
access_window_end=2026-11-30T08:00:00.000Z
revocation_deadline_wat=2026-11-30T09:00:00+01:00
excess_privilege_risk=ACCEPTED
revocation_operator=<<named_human>>
pregrant_checks=PASS
```

This phrase must explicitly identify Paul, email, project `opero`, Project Editor, approved access window, excess-privilege risk acceptance, revocation operator, and successful pre-grant checks.

**Historical note:** Phrase was prepared for future grant; membership is now **ACTIVE** via owner grant evidenced 2026-11-19T14:39Z (screenshot + GraphQL).  

### K.12 Execution restrictions (held this gate)

No production configuration mutations · No production restoration test · No deployments · No customer invitations · No upload activation · No checkout/AI activation · **BullMQ email queue not resumed** · No pilot activation.  
Non-prod `korapay-rehearsal` variable writes with `--skip-deploys` only — **completed**.

---

## L. Authorization outcome

| Item | Result |
|------|--------|
| Backup acceptance | **OWNER-CONFIRMED** |
| Signed acceptance evidence | **PENDING** (optional residual) |
| Railway membership (independent) | **PASS** — `MEMBER` / Can Edit on `opero` |
| MFA | **OWNER-CONFIRMED ENABLED** (GraphQL 2FA N/A for others) |
| Reachability | **PASS** |
| Project access | **PASS** |
| Scope | **PASS** (project-only) |
| Recovery rehearsal | **PASS** |
| Revocation readiness | **PASS** |
| Excess-privilege risk | **Documented** (held) |
| Approved pilot window | **Preserved** — 23–30 Nov 2026 |
| Production emergency controls | **Preserved** |
| Opero app role (Paul) | **ANALYST** — unchanged |
| Access-revocation deadline | **30 November 2026, 09:00 WAT** |
| Revocation operator | **Chijioke Odenigbo** |
| Incident-response (backup Railway recovery) | **PASS** |
| Pilot activation | **NO-GO** |

### L.1 Outstanding (explicit)

1. Actual Railway membership **revocation** by deadline (capability ready; not executed now)  
2. Optional independently retained signed acceptance artifact  
3. Cohort invitations + time-boxed upload arm (separate authorizes)  

**STOP FOR OWNER REVIEW.**
