# Opero — Paul Railway Access Revoke Acceptance

**Date:** 2026-11-29T07:40:35Z  
**Authorization:** `AUTHORIZE OPERO PAUL RAILWAY ACCESS REVOKE`  
**Verdict:** **PASS**  
**Operator:** Chijioke Odenigbo (`mailbiggerdee@gmail.com`)  
**Deadline:** 2026-11-30 09:00 WAT (executed early under owner authorize)  
**Preflight:** `OPERO-PAUL-RAILWAY-REVOKE-PREFLIGHT.md`

**STOP FOR OWNER REVIEW.**

---

## Summary

| Field | Result |
|-------|--------|
| Overall | **PASS** |
| Railway project | `opero` · `bf175737-b3da-4bc3-b8a5-77c354e3ff09` |
| Removed membership | id / userId `f9c9afd4-90f5-4822-b0a4-984b48b96710` |
| Identity | Paul Isikwei · `paulisikwei@gmail.com` · display `paul isikwei (iPaul)` |
| Pre role | **MEMBER** (UI Can Edit) |
| Post `project.members` | **empty / Paul absent** |
| Mutation | `projectMemberRemove` → `data.projectMemberRemove: []` |
| Opero app role | **ANALYST preserved** on `opero-live-pilot` (`6693e901-…`) · user `c5492afc-…` |
| Production env / deploys | **Not mutated** |

---

## Execution evidence

### 1. Pre-remove (GraphQL)

`project.members` count **1**:

| id | role | email | name |
|----|------|-------|------|
| `f9c9afd4-90f5-4822-b0a4-984b48b96710` | MEMBER | `paulisikwei@gmail.com` | `paul isikwei (iPaul)` |

### 2. Mutation

```graphql
mutation($input: ProjectMemberRemoveInput!) {
  projectMemberRemove(input: $input) { id email role name }
}
# input.projectId = bf175737-b3da-4bc3-b8a5-77c354e3ff09
# input.userId    = f9c9afd4-90f5-4822-b0a4-984b48b96710
```

Response: `{ "data": { "projectMemberRemove": [] } }` at **2026-11-29T07:40:35Z**.

### 3. Post-remove (GraphQL)

`project.members` count **0** · `PAUL_ABSENT=true`.

### 4. App role preservation (read-only prod DB via API SSH)

| Field | Value |
|-------|-------|
| user_id | `c5492afc-1735-405d-b15d-dbe70759a993` |
| email | `paulisikwei@gmail.com` |
| role | **ANALYST** |
| organization | `Opero Live Pilot` / `opero-live-pilot` · `6693e901-9051-49bc-82a6-20094835432c` |

---

## Restrictions held

No production variable changes · No deployments · No Opero app role / membership mutations · No account deletion.

---

## STOP

Paul’s Railway project Editor access on `opero` is revoked. Opero ANALYST access unchanged. No further mutate without a new authorize.
