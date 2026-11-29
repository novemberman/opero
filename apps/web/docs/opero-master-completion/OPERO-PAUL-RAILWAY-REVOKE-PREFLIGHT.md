# Opero — Paul Railway Access Revoke Preflight

**Date:** 2026-11-29T07:40Z  
**Status:** **PREFLIGHT PASS · REVOKE EXECUTED PASS** (see `OPERO-PAUL-RAILWAY-REVOKE-ACCEPTANCE.md`)  
**Deadline:** **2026-11-30 09:00 WAT** (`2026-11-30T08:00:00.000Z`)  
**Executed:** **2026-11-29T07:40:35Z** under `AUTHORIZE OPERO PAUL RAILWAY ACCESS REVOKE`  
**Operator:** Chijioke Odenigbo (`mailbiggerdee@gmail.com`) · workspace ADMIN  
**Companion:** `OPERO-BACKUP-RAILWAY-ACCESS-AND-RECOVERY-ACCEPTANCE.md` · `OPERO-RESTRICTED-PILOT-INCIDENT-RESPONSE-AUTHORIZATION.md`

---

## Context

Paul Isikwei holds temporary **project MEMBER / Can Edit** on Railway project `opero` for backup IR during the restricted-pilot window. Commercial open is already live; OS Command Center + Guide V1 production deploy completed 2026-11-29 (`b164ab4…`). Calendar revoke remains mandatory by the deadline above.

Paul’s **Opero app role (ANALYST)** is separate and is **not** in scope for this revoke.

---

## Independent re-verification (2026-11-29T07:40Z)

| Check | Result |
|-------|--------|
| Project | `opero` · `bf175737-b3da-4bc3-b8a5-77c354e3ff09` |
| Paul membership | **ACTIVE** — id `f9c9afd4-90f5-4822-b0a4-984b48b96710` |
| Role | **`MEMBER`** (UI Can Edit) |
| Email | `paulisikwei@gmail.com` · display `paul isikwei (iPaul)` |
| Mutation available | **`projectMemberRemove`** (GraphQL) |
| Production health (spot) | API/web **ok** @ `b164ab4…` (unchanged by this preflight) |

---

## Execute-on-authorize steps (not run)

1. Confirm owner phrase received (below).  
2. GraphQL `projectMemberRemove` with membership id `f9c9afd4-90f5-4822-b0a4-984b48b96710`.  
3. Re-query `project.members` — assert `paulisikwei@gmail.com` **absent**.  
4. Confirm Paul’s Opero app ANALYST membership **unchanged**.  
5. Write `OPERO-PAUL-RAILWAY-REVOKE-ACCEPTANCE.md` with timestamp + evidence.  
6. Update IR / backup acceptance + ledger.

**Out of scope unless separately authorized:** production env changes, deployments, app role changes, MFA/account deletion.

---

## Required owner authorize

```text
AUTHORIZE OPERO PAUL RAILWAY ACCESS REVOKE
member=paulisikwei@gmail.com
project=opero
membership_id=f9c9afd4-90f5-4822-b0a4-984b48b96710
deadline=2026-11-30T08:00:00.000Z
preserve_app_role=ANALYST
```

---

## Countdown

| Now (approx) | Deadline | Remaining |
|--------------|----------|-----------|
| 2026-11-29 ~08:40 WAT | 2026-11-30 09:00 WAT | **~24 hours** |

**Revoke executed 2026-11-29T07:40:35Z — PASS.** See `OPERO-PAUL-RAILWAY-REVOKE-ACCEPTANCE.md`.
