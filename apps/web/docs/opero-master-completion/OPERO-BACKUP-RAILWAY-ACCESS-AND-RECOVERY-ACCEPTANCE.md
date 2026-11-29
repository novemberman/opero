# Opero — Final Backup Railway Access and Recovery Acceptance

**Date:** 2026-11-19T14:39Z  
**Authorization:** `OPERO — FINAL BACKUP RAILWAY ACCESS AND RECOVERY ACCEPTANCE`  
**Status:** **PROJECT ACCESS PASS · SCOPE PASS · RECOVERY REHEARSAL PASS · REVOCATION READINESS PASS · IR PASS (backup Railway recovery) · PILOT ACTIVATION NO-GO**  
**STOP FOR OWNER REVIEW.**

---

## New evidence recorded

### Owner-provided screenshot (attestation)

| Field | Owner-reported / recorded |
|-------|---------------------------|
| Identity | **Paul Isikwei (iPaul)** |
| Email | `paulisikwei@gmail.com` |
| Access shown | **Can Edit** |
| Project | Owner reports approved **`opero`** project |
| Classification | **Owner-provided UI evidence** (screenshot not filed as binary in repo; content attested here and cross-checked via Railway GraphQL) |

### Independent Railway GraphQL verification (2026-11-19T14:36Z–14:39Z)

| Check | Result |
|-------|--------|
| Project | `opero` · id `bf175737-b3da-4bc3-b8a5-77c354e3ff09` |
| Paul project membership | **Present** — id `f9c9afd4-90f5-4822-b0a4-984b48b96710` |
| GraphQL role | **`MEMBER`** (Railway `ProjectRole`; UI **Can Edit** ≡ Editor capability) |
| Display name | `paul isikwei (iPaul)` |
| Workspace `novemberman's Projects` members | Only `mailbiggerdee@gmail.com` **ADMIN** — Paul **absent** |
| Paul’s membership on other workspace projects (15/16 listed) | **None** — only `opero` |

---

## Task results

### 1–3. Project access, scope, recovery capability

| Gate | Verdict | Evidence |
|------|---------|----------|
| Project access | **PASS** | Active `opero` project member; role `MEMBER` / Can Edit |
| Scope | **PASS** | Project-scoped only; not workspace member; not member of other workspace projects |
| Can Edit / MEMBER recovery capability | **PASS** | Project Editor/MEMBER can view+modify env vars and apply runtime per Railway project-member model (IR §I.1–I.2); sufficient to set `EMERGENCY_DISABLE_UPLOADS=true` and clear pilot window flags |

**Excess-privilege residual (preserved):** Project MEMBER/Editor can read secrets and change any variable on `opero` (all environments including `production`). Accepted for restricted-pilot duration with mandatory revoke-by deadline.

### 4. Screenshot evidence

**Recorded** as owner-provided evidence above; independently corroborated by GraphQL membership.

### 5. Opero application role

| Field | Status |
|-------|--------|
| Paul’s Opero app role | **ANALYST** — **preserved unchanged** |
| Note | ANALYST does **not** grant Railway access; Railway MEMBER is separate |

### 6. Non-production recovery rehearsal

| Field | Value |
|-------|--------|
| Target | Project `opero` · environment **`korapay-rehearsal`** (non-production) |
| Services | `opero-api`, `opero-worker` |
| Operator | Primary **Chijioke Odenigbo** (`mailbiggerdee@gmail.com`) executing restore path available to project MEMBER |
| Deployments | **`--skip-deploys`** — no Railway deploy triggered |
| Production | **Not mutated** |

| Step (runbook order) | Result |
|----------------------|--------|
| 1. `EMERGENCY_DISABLE_UPLOADS=true` first | **PASS** — set on api + worker |
| 2. `PILOT_UPLOAD_ENABLED=false` | **PASS** — set on api + worker |
| 3. Verify read-back | api/worker: uploads emergency **true**, pilot upload **false**, checkout emergency **true** (api) |
| Production spot-check after | uploads **true**, pilot **false**, checkout **true**, registration **false**, live pilot **false** |

**Recovery rehearsal: PASS**  
**Production restoration test: NOT PERFORMED** (forbidden).

### 7–8. Revocation readiness

| Field | Value |
|-------|--------|
| Capability | Railway GraphQL mutation **`projectMemberRemove`** available |
| Responsible operator | **Chijioke Odenigbo** · Railway `mailbiggerdee@gmail.com` · workspace **ADMIN** |
| Access-revocation deadline | **30 November 2026, 09:00 WAT** (`2026-11-30T08:00:00.000Z`) |
| Actual revocation now | **EXECUTED PASS** — 2026-11-29T07:40:35Z · `OPERO-PAUL-RAILWAY-REVOKE-ACCEPTANCE.md` |
| Post-revoke verification | `project.members` no longer lists `paulisikwei@gmail.com` (**PASS**) |

**Revocation readiness: PASS** → **Revocation execution: PASS** (owner `AUTHORIZE OPERO PAUL RAILWAY ACCESS REVOKE`).

### 9. Production emergency restrictions (read-only)

| Control | Observed |
|---------|----------|
| `EMERGENCY_DISABLE_UPLOADS` | **true** |
| `EMERGENCY_DISABLE_CHECKOUT` | **true** |
| `PILOT_UPLOAD_ENABLED` | **false** |
| `PUBLIC_REGISTRATION_ENABLED` | **false** |
| `LIVE_PILOT_ENABLED` | **false** |
| OpenAI / Anthropic keys | **ABSENT** |
| API health / ready | **ok** / **ready** · `7e30fba…` |
| BullMQ email queue resume | **Not performed** |

---

## Required verdicts

| Gate | Verdict |
|------|---------|
| Project access | **PASS** |
| Scope | **PASS** |
| Recovery rehearsal | **PASS** |
| Revocation readiness | **PASS** |
| Incident response (backup Railway recovery) | **PASS** |
| Pilot activation | **NO-GO** |

### Residuals (do not reopen Railway recovery PASS)

| Residual | Status |
|----------|--------|
| Independently retained signed acceptance artifact | **PENDING** (owner confirmation + reachability PASS held) |
| MFA independent GraphQL attestation | **Unavailable** for non-self users; MFA remains **OWNER-CONFIRMED ENABLED** |
| Actual membership revocation | **PASS** — executed **2026-11-29T07:40:35Z** (before deadline) · `OPERO-PAUL-RAILWAY-REVOKE-ACCEPTANCE.md` |
| Cohort invites / time-boxed upload arm | **Not authorized** |

---

## Restrictions held

No production configuration mutations · No production restoration test · No deployments · No pilot invitations · No uploads enabled · No checkout/AI activation · No email queue resume · No pilot activation.

**STOP FOR OWNER REVIEW.**
