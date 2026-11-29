# Opero Guide V1 — Implementation Acceptance

**Date:** 2026-11-19 (merge authorized 2026-11-29)  
**Branch:** `feature/opero-guide-v1` → `main`  
**Status:** **MERGED TO MAIN · FEATURE FLAG DEFAULT OFF · NOT DEPLOYED · PRODUCTION ENABLE NO-GO**  
**Authorization:** `AUTHORIZE OPERO GUIDE V1 MERGE TO MAIN` (`scope=apps/web_only`, `feature_flag=default_off`)  
**Scope:** Deterministic floating financial-review companion (apps/web only)

---

## Verdict

| Gate | Result |
|------|--------|
| Isolated feature branch | **PASS** — `feature/opero-guide-v1` |
| Feature flag default OFF | **PASS** — `NEXT_PUBLIC_GUIDE_V1` unset/false → hidden |
| No LLM / AI provider calls | **PASS** — smoke + architecture |
| No financial scoring / confirmation mutations | **PASS** |
| Unit + component + related regression tests | **PASS** (128 web vitest) |
| Typecheck | **PASS** |
| Merge to `main` (flag default OFF) | **PASS** — owner `AUTHORIZE OPERO GUIDE V1 MERGE TO MAIN` (2026-11-29) |
| Production deploy / flag enable / migrations | **NOT DONE** (restricted) |
| **GO / NO-GO for production enable** | **NO-GO** until separate `AUTHORIZE OPERO GUIDE V1 PRODUCTION ENABLE` |

---

## Implemented components

| Component | Path | Role |
|-----------|------|------|
| `GuideProvider` | `src/components/guide/guide-provider.tsx` | Open/close, context publish, focus restore, flag gate |
| `GuideFab` | `src/components/guide/guide-fab.tsx` | Minimized floating assistant button |
| `GuidePanel` | `src/components/guide/guide-panel.tsx` | Expandable desktop panel / mobile sheet |
| `GuideHeader` | `src/components/guide/guide-header.tsx` | Title, deterministic badge, close |
| `GuideProgressSummaryView` | `src/components/guide/guide-progress-summary.tsx` | Progress chip + `aria-live` |
| `GuideSuggestedQuestions` | `src/components/guide/guide-suggested-questions.tsx` | Contextual questions |
| `GuideExplanationView` | `src/components/guide/guide-explanation-view.tsx` | Explain / Understand / Next Step modes |
| `GuideEvidenceLink` | `src/components/guide/guide-evidence-link.tsx` | Authorized in-app evidence deep-links |
| Context bridges | `src/components/guide/guide-context-bridge.tsx` | Document / readiness / BHS / report publishers |
| Design-system fixture | `src/app/design-system/guide/page.tsx` | Force-enabled playground (no tenant secrets) |

### Lib (pure / deterministic)

| Module | Path |
|--------|------|
| Types | `src/lib/guide/guide-context.ts` |
| Feature flag | `src/lib/guide/guide-feature-flag.ts` |
| Taxonomy (8 topics) | `src/lib/guide/guide-taxonomy.ts` |
| Screen map | `src/lib/guide/guide-screen-map.ts` |
| Progress | `src/lib/guide/guide-progress.ts` |
| Resolver | `src/lib/guide/guide-resolver.ts` |
| Evidence auth | `src/lib/guide/guide-evidence.ts` |
| Safe analytics helpers | `src/lib/guide/guide-analytics-safe.ts` |

---

## Files changed

### New

- `apps/web/src/components/guide/*` (provider, fab, panel, header, progress, questions, explanation, evidence, bridges, index)
- `apps/web/src/lib/guide/*` (+ unit/smoke tests)
- `apps/web/src/components/guide/guide-panel.browser.test.tsx`
- `apps/web/src/app/design-system/guide/page.tsx`
- `apps/web/docs/opero-master-completion/OPERO-GUIDE-V1-IMPLEMENTATION-ACCEPTANCE.md`

### Modified (integration only — no scoring / confirm workflow logic changes)

- `apps/web/src/components/workspace/workspace-shell.tsx` — mount `GuideProvider`
- `apps/web/src/components/extraction-review-board.tsx` — optional `onFilterChange` mirror for Guide
- `apps/web/src/app/organizations/[orgId]/documents/[documentId]/page.tsx` — context bridge + `?line=` scroll
- `apps/web/src/app/organizations/[orgId]/readiness/page.tsx` — readiness bridge
- `apps/web/src/app/organizations/[orgId]/diagnostics/[runId]/page.tsx` — BHS bridge
- `apps/web/src/app/organizations/[orgId]/reports/[reportId]/page.tsx` — report bridge
- `apps/web/vitest.config.mts` — Oxc JSX runtime + include `*.browser.test.tsx`

### Explicitly unchanged

- Diagnostic scoring formulas / engines  
- Extraction confirm submit APIs  
- Readiness gate enforcement  
- AI interpretation routes / NarrativePanel  
- Restricted-pilot arming, invitations, upload activation, checkout  
- Database migrations  

---

## Feature-flag behavior

| Environment | `NEXT_PUBLIC_GUIDE_V1` | Assistant chrome |
|-------------|------------------------|------------------|
| Production (current) | unset / not enabled | **Hidden** |
| Staging / rehearsal | unset unless explicitly set | **Hidden** by default |
| Local (default) | unset | **Hidden** |
| Local enable | `1` / `true` / `on` | FAB + panel available |
| Design-system `/design-system/guide` | `forceEnabled` prop | Visible for fixture QA only |

Flag does **not** arm uploads, AI, email, or checkout.

---

## Test results

Command (apps/web):

```bash
pnpm test
pnpm typecheck
```

| Suite | Result |
|-------|--------|
| `guide-feature-flag.test.ts` | PASS |
| `guide-taxonomy.test.ts` | PASS |
| `guide-screen-map.test.ts` | PASS |
| `guide-progress.test.ts` | PASS |
| `guide-resolver.test.ts` | PASS |
| `guide-evidence.test.ts` | PASS |
| `guide-no-ai-network.smoke.test.ts` | PASS |
| `guide-panel.browser.test.tsx` (a11y / mobile / flag / open-close) | PASS |
| Related extraction / readiness / health-score regression | PASS |
| **Full `@opero/web` vitest** | **30 files · 128 tests · PASS** |
| `pnpm typecheck` | PASS |

### Accessibility results (component)

| Check | Result |
|-------|--------|
| FAB `aria-label` / `aria-expanded` / `aria-controls` | PASS |
| Panel `role="dialog"` + `aria-modal="true"` + labelled title | PASS |
| Esc closes panel | PASS |
| Focus returns toward FAB on close (provider) | Implemented |
| Progress `aria-live="polite"` | Implemented |
| Mobile sheet backdrop dismiss + `data-mobile` | PASS |
| Mode tabs Explain / Understand / Next Step | PASS |
| Screen-reader distinction from AI (“Deterministic help”) | Implemented |

### Evidence-link authorization

| Check | Result |
|-------|--------|
| Org-scoped relative hrefs allowed | PASS |
| Cross-tenant / absolute / protocol URLs rejected | PASS |
| Evidence keys truncated (no raw amounts) | PASS |

### No-AI-network smoke

| Check | Result |
|-------|--------|
| Guide lib/components have no `fetch` / `apiFetch` | PASS |
| No AI panel / OpenAI host / interpret route imports | PASS |
| No `submitExtractionReview` in Guide tree | PASS |

---

## Acceptance criteria mapping

| Criterion | Status |
|-----------|--------|
| Assistant hidden when flag OFF | **PASS** |
| Opens/closes when enabled locally (`forceEnabled` / env) | **PASS** |
| Explanations match current review context | **PASS** (resolver + bridges) |
| Suggested actions remain read-only | **PASS** (navigation links only) |
| Evidence links respect authorization | **PASS** |
| No LLM requests | **PASS** |
| Existing review/scoring workflows unchanged | **PASS** |
| Accessibility checks pass | **PASS** (component suite) |
| Existing regression tests pass | **PASS** |

---

## Known limitations

1. **V1 content is English-only** curated taxonomy; no localization.  
2. **No PDF bounding-box overlay** — evidence uses existing page/sheet/cell/snippet deep-links.  
3. **Metadata confirmed state** is not fully mirrored from `StatementMetadataPanel` (statement type is published; confirmation still explained generically).  
4. **Guide does not stream** and must not be mistaken for AI narrative (`/ai/*` remains a separate dormant path).  
5. **Playwright E2E against live org routes** not executed in this authorize (local unit/component coverage only).  
6. **Analytics** helpers are opaque and unused by default (no financial values logged).  
7. **Flag remains OFF** in every deployed environment until a separate production-enable authorize.

---

## Production impact assessment

| Area | Impact |
|------|--------|
| Production runtime (flag OFF) | **None visible** — Guide chrome not rendered |
| Bundle | Adds Guide modules behind flag gate; no API/worker changes |
| Data / DB | **None** — no migrations |
| Scoring / readiness / confirm | **None** — read-only presentation reuse |
| Pilot dormancy / invitations / uploads / checkout | **Unchanged** |
| AI / LLM | **Unchanged / unused by Guide** |

---

## GO / NO-GO for future controlled release

### Merge to main — **PASS** (2026-11-29)

Merged under `AUTHORIZE OPERO GUIDE V1 MERGE TO MAIN` with `scope=apps/web_only` and `feature_flag=default_off`. Guide chrome remains hidden unless `NEXT_PUBLIC_GUIDE_V1` is explicitly truthy.

### **NO-GO for production enablement**

Do **not**:

- Deploy to production without separate authorize  
- Set `NEXT_PUBLIC_GUIDE_V1` in production  
- Run migrations  
- Change restricted-pilot / commercial posture as part of Guide  

Suggested future authorize phrase (not issued):

```text
AUTHORIZE OPERO GUIDE V1 PRODUCTION ENABLE
feature_flag=NEXT_PUBLIC_GUIDE_V1
environments=production
safety_checks=PASS
```

---

## STOP AFTER MERGE

Guide V1 is on `main` with flag default OFF. No production deploy and no production flag enablement in this authorize.
