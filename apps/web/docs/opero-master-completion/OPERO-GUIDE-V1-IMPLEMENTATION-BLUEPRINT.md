# Opero Guide V1 — Implementation Blueprint

**Date:** 2026-11-19T07:52Z  
**Status:** **BLUEPRINT ONLY · NOT IMPLEMENTED · NOT DEPLOYED**  
**Scope:** Deterministic floating financial-review assistant for the Next.js workspace UI  
**Production SHA (reference):** `7e30fba61e8e4b60be50df50370af0a1d67a2b6b` (api health) · web health `31749a3…`

**STOP FOR OWNER REVIEW.**  
No production changes. No deployments. No database migrations. No AI activation. No restricted-pilot scope change. This document is an implementation blueprint only.

---

## Report summary

| Item | Result |
|------|--------|
| Component architecture | Defined (§1) |
| Review-screen integration points | Mapped (§2) |
| Explanation-content model | Defined (§3) |
| Interaction design | Defined (§4) |
| Security boundaries | Defined (§5) |
| Test strategy | Defined (§6) |
| Estimated implementation effort | **5–8 engineer-days** (§7) |
| Production mutation | **None** |
| AI / LLM | **Out of scope** |

---

## 0) Objective and non-goals

### Objective

Design a floating, expandable financial review assistant (“Opero Guide”) that explains financial concepts, extracted entities, review statuses, diagnostic results, and next steps in plain language — using **deterministic, curated content** bound to tenant-scoped, already-loaded review context.

### Non-goals (V1)

- No LLM, external AI, or reuse of `NarrativePanel` / AI interpretation APIs as explanation engines.  
- No automatic confirmations, corrections, score changes, or readiness-gate bypass.  
- No new production services, migrations, or webhook changes.  
- No PDF bounding-box overlay (web UI has page/cell/snippet evidence only today).  
- No client analytics that include financial values, snippets, or entity labels.  
- Does not change restricted-pilot dormancy or invitation/arm authorization.

### Relationship to existing AI product

| Surface | Role |
|---------|------|
| `/organizations/[orgId]/ai/*` + `NarrativePanel` / `GroundingPanel` | Optional **AI-generated** interpretation (separate product path; currently dormant in pilot) |
| **Opero Guide V1** | Always-on **deterministic** coachmarks / FAQ / progress guidance |

Guide copy and chrome must be visually and verbally distinct from “AI-generated interpretation.”

---

## 1) Component architecture

### 1.1 Package layout (proposed)

All new code under `apps/web` only (no API/worker changes for V1):

```text
apps/web/src/
  components/guide/
    guide-provider.tsx          # open/close state, screen context, focus restore
    guide-fab.tsx               # minimized floating button
    guide-panel.tsx             # expandable panel shell (dialog semantics)
    guide-header.tsx            # title, progress chip, close
    guide-suggested-questions.tsx
    guide-explanation-view.tsx  # renders resolved GuideEntry
    guide-evidence-link.tsx     # deep-link to document/line evidence fields
    guide-progress-summary.tsx  # review-progress awareness
  lib/guide/
    guide-taxonomy.ts           # static content registry (ids, titles, bodies)
    guide-screen-map.ts         # pathname → GuideScreenId + default topics
    guide-context.ts            # types for read-only screen context
    guide-resolver.ts           # pure: (screen, context, questionId) → GuideEntry
    guide-progress.ts           # pure: summarize ExtractionReviewSummary / readiness
    guide-analytics-safe.ts     # optional opaque event helpers (ids/kinds only)
  app/design-system/guide/
    page.tsx                    # fixture playground (no tenant data)
```

### 1.2 Runtime composition

```text
WorkspaceShell
  ├── Sidebar / Header / #main {children}
  └── GuideProvider (client)
        ├── GuideFab          (minimized default)
        └── GuidePanel        (expanded overlay / sheet)
              ├── GuideProgressSummary
              ├── GuideSuggestedQuestions
              └── GuideExplanationView
                    └── GuideEvidenceLink[]
```

**Mount point:** `WorkspaceShell` (`apps/web/src/components/workspace/workspace-shell.tsx`), sibling to `<main id="main">`, so Guide appears on all authenticated org routes without per-page chrome duplication. Pages that have rich context **publish** read-only snapshots into `GuideProvider` via a small context API (or React context set from page hooks).

### 1.3 Core types (proposed)

```ts
type GuideScreenId =
  | "documents_list"
  | "document_review"
  | "diagnostics_list"
  | "diagnostic_run"
  | "readiness"
  | "reconciliations"
  | "reports_list"
  | "report_detail"
  | "workspace_other";

type GuideTopicId =
  | "statement_metadata"
  | "extracted_figures"
  | "unmapped_entities"
  | "low_confidence"
  | "human_confirmation"
  | "xray_readiness"
  | "bhs_dimensions"
  | "report_interpretation";

type GuideEntry = {
  id: string;
  topic: GuideTopicId;
  title: string;
  body: string[];           // plain-language paragraphs (static templates filled with non-sensitive counts/labels only)
  suggestedFollowUps: string[];
  evidenceLinks: GuideEvidenceRef[];
  nextSteps: { label: string; href: string; reason: string }[];
  progressHint?: string;    // e.g. "3 of 12 monetary figures still pending"
};

type GuideEvidenceRef = {
  label: string;
  href: string;             // in-app route only
  pageNumber?: number | null;
  sheetName?: string | null;
  cellRef?: string | null;
  evidenceKeyTruncated?: string; // never full raw financial amount
};
```

### 1.4 Data flow (deterministic)

1. Route → `guide-screen-map` selects `GuideScreenId` + default suggested questions.  
2. Active page optionally supplies `GuideScreenContext` (counts, statuses, presentation **kinds**, opaque IDs — not free-form model dumps).  
3. `guide-resolver` selects static taxonomy entries and fills **safe placeholders** (`{pendingCount}`, `{dimensionLabel}`, `{readinessHeadline}`).  
4. Panel renders; user actions are navigation / focus only — **no mutations**.

Reuse existing presentation libs as the single source of status copy where possible:

| Lib | Reuse for |
|-----|-----------|
| `extraction-review-presentation.ts` | Progress filters, unmapped/pending counts, concept labels |
| `monetary-presentation.ts` | Confirmed vs provisional vs undetermined explanations |
| `health-score-presentation.ts` | BHS withheld/pending/scored copy (never invent scores) |
| `diagnostic-dimensions.ts` | Dimension blurbs |
| `diagnostic-metric-presentation.ts` | Metric status tones/labels |
| `readiness-presentation.ts` | Readiness headlines + issue → next-step hrefs |

---

## 2) Review-screen integration points

### 2.1 Primary screens (initial coverage)

| # | Coverage area | Route / file | Guide context to publish | Suggested entry topics |
|---|---------------|--------------|--------------------------|------------------------|
| 1 | Statement metadata | `documents/[documentId]/page.tsx` + `statement-metadata.tsx` | Metadata confirmation state, statement type | `statement_metadata` |
| 2 | Extracted figures | same + `ExtractionReviewBoard` / `ExtractionLineCard` | `ExtractionReviewSummary`, active filter, selected line id (opaque) | `extracted_figures` |
| 3 | Unmapped entities | board filter `unmapped_monetary` | `unmappedMonetary` count | `unmapped_entities` |
| 4 | Low-confidence | soft scale attention / quality flags | counts of soft scale / quality attention (not raw confidence scores as authority) | `low_confidence` |
| 5 | Human confirmation | line card confirm UX | pending vs confirmed monetary counts; remind CONFIRMED-only rule | `human_confirmation` |
| 6 | X-Ray readiness | `readiness/page.tsx` + readiness components | status, checklist pass/fail counts, issue codes | `xray_readiness` |
| 7 | BHS dimensions | `diagnostics/[runId]/page.tsx` + `HealthScorePanel` | score **kind** only + included/excluded dimension labels | `bhs_dimensions` |
| 8 | Report interpretation | `reports/[reportId]/page.tsx` | report status, limitations list presence | `report_interpretation` |

### 2.2 Secondary / adjacent (V1 light coverage)

| Screen | Integration |
|--------|-------------|
| Documents list | Generic “how review works” + link into first pending doc if known |
| Diagnostics list | Explain diagnostic run statuses; deep-link latest run |
| Reconciliations | Explain evidence conflicts; link issue actions |
| AI pages | Guide may appear but must **not** claim to be the AI narrator; prefer redirecting to readiness/diagnostics topics |
| Billing / members / settings | Guide minimized; generic workspace help only or hidden via screen map |

### 2.3 Context publication API (proposed)

```ts
// From document review page (illustrative)
useGuideContext({
  screen: "document_review",
  orgId,
  documentId,
  summary: summarizeExtractionReview(lines), // counts only
  preferredFilter,
  focusedLineId: null | string,
  metadata: { confirmed: boolean; statementType?: string },
});
```

Pages already fetch tenant data for UI; Guide **reads that snapshot**, does not open new privileged APIs in V1. If a dedicated read-only Guide context endpoint is later justified, it must be tenant-scoped and return presentation summaries only — **not required for V1** and **no migration**.

### 2.4 Evidence links

Map to existing UI evidence fields (no bbox layer):

| Source | Link behavior |
|--------|----------------|
| Extraction line | `/organizations/{orgId}/documents/{documentId}` + optional hash/query `?line={id}` (add client scroll-to-line if missing) showing page/sheet/cell/snippet already on card |
| Finding | Existing `FindingCard` document link pattern |
| Readiness issue | `readinessIssueAction(...).href` |
| Metric | Stay on diagnostic run; explain `formulaId` / input refs as text, no fabricated values |

---

## 3) Explanation-content model

### 3.1 Taxonomy (initial eight topics)

| Topic ID | Plain-language purpose | Example suggested questions |
|----------|------------------------|-----------------------------|
| `statement_metadata` | Period, currency, statement type, why metadata must be confirmed | “Why do I need to confirm the period?” |
| `extracted_figures` | What an extracted line is; raw vs normalized; monetary vs contextual | “What does this figure mean?” |
| `unmapped_entities` | UNMAPPED monetary lines cannot drive diagnostics until mapped/confirmed | “Why is this unmapped?” |
| `low_confidence` | Soft scale / quality attention is informational; distinct from mandatory scale review | “What does low confidence mean?” |
| `human_confirmation` | Only `CONFIRMED` establishes figures; Guide never confirms for the user | “What happens when I confirm?” |
| `xray_readiness` | READY / PARTIALLY_READY / ACTION_REQUIRED / BLOCKED and next steps | “Why can’t I generate a report?” |
| `bhs_dimensions` | Profitability, liquidity, leverage, efficiency, cash flow — blurbs + exclusion reasons | “What does liquidity measure?” |
| `report_interpretation` | How to read report sections, limitations, and that Guide ≠ AI narrative | “How should I read this report?” |

### 3.2 Content authoring rules

1. **Static registry** in `guide-taxonomy.ts` (TypeScript const objects) — versioned string ids.  
2. Placeholders limited to: counts, status enums, display labels from existing maps (`FINANCIAL_CONCEPT_DISPLAY_LABELS`, `dimensionLabel`), readiness headlines.  
3. **Forbidden placeholders:** raw amounts, full evidence snippets, personal names, API payloads.  
4. Every entry ends with **what Guide will not do** when relevant (e.g. “Guide cannot confirm this figure for you”).  
5. Next steps must reuse existing routes/actions (`readinessIssueAction`, document filters) — no invented remediation.

### 3.3 Progress awareness model

Derived purely from existing summaries:

| Signal | Source |
|--------|--------|
| Pending monetary reviews | `ExtractionReviewSummary.pendingMonetary` |
| Unmapped monetary | `unmappedMonetary` |
| Scale confirmation required | `scaleConfirmationRequired` |
| Soft scale attention | `scaleConfidenceAttention` |
| Confirmed count | `confirmed` |
| Readiness status | `readinessStatusPresentation` |
| BHS kind | `resolveHealthScorePresentation(...).kind` |

Progress chip example: “Review progress: 9 confirmed · 3 pending · 1 unmapped” (counts only).

---

## 4) Interaction design

### 4.1 Chrome

| State | Behavior |
|-------|----------|
| **Minimized (default)** | Circular / pill FAB bottom-right; label “Guide”; `aria-label="Open Opero Guide"` |
| **Expanded (desktop)** | Anchored panel (~360–400px) above FAB; does not cover entire workspace |
| **Expanded (mobile)** | Bottom sheet ~80–90vh; full-width; focus trapped |
| **Closed** | Returns focus to FAB |

Z-index: coordinate with toast host (`z-50`) and mobile nav (`z-40`) — FAB at `z-40`/`z-50` with bottom offset above toast stack when toasts visible.

### 4.2 Interaction loop

1. User opens Guide → sees progress summary + suggested questions for current screen.  
2. User picks a question or topic → explanation view.  
3. Optional evidence / next-step links navigate in-app; panel may stay open or collapse on navigate (prefer stay open on desktop, collapse on mobile after navigation).  
4. Esc / Close collapses; backdrop dismiss on mobile sheet.

### 4.3 Context awareness

- Pathname changes update suggested questions.  
- On document review, if `preferredFilter` or focused line implies unmapped/low-confidence, surface those topics first.  
- On readiness `BLOCKED`, prioritize blocking issue explanations + linked actions.

### 4.4 Accessibility requirements

| Requirement | Implementation note |
|-------------|---------------------|
| Keyboard | Tab order FAB → panel controls; Esc closes; Enter activates suggestions |
| Screen reader | FAB name/state (`aria-expanded`); panel `role="dialog"` + `aria-modal="true"` + labelled title; live region for progress updates (`aria-live="polite"`) |
| Focus | Use native `<dialog>` / `showModal()` pattern already in `components/ui/dialog.tsx` **or** equivalent focus trap; restore focus to FAB on close |
| Motion | Respect `prefers-reduced-motion` for expand/collapse |
| Contrast | Follow existing navy/gold/surface tokens; do not rely on tooltip-only hover content for critical help |
| SR-only | Icon-only controls need text alternatives |

### 4.5 Visual distinction from AI

- Title: **“Opero Guide”** (never “AI Assistant”).  
- Badge: “Deterministic help” / “In-app guide”.  
- No streaming typewriter UX that implies generation.

---

## 5) Security boundaries

| Boundary | Rule |
|----------|------|
| Determinism | Explanations from static taxonomy + presentation libs only |
| No LLM | No calls to OpenAI/Anthropic/AI routes from Guide components |
| No auto-correct | Guide has no write handlers for extraction/review/diagnostics |
| No auto-confirm | Confirm remains exclusive to `ExtractionLineCard` / submit APIs |
| No fabricated values | Never invent amounts, scores, or readiness outcomes |
| No scoring changes | Do not call diagnostic engines or alter weights |
| No reliability bypass | Do not suggest ignoring READY gates or emergency disables |
| Tenant scope | Context only for current `orgId` from workspace shell; no cross-tenant IDs |
| Read-only | V1 consumes page-published snapshots; optional future API must be GET + membership-checked |
| Logging / analytics | If any events: route name, `GuideScreenId`, `GuideTopicId`, opaque document/run ids, presentation **kinds** only — **never** amounts, snippets, labels raw, or PII |
| Pilot scope | Feature flag recommended (`NEXT_PUBLIC_GUIDE_V1=1` or server flag) default **off** in production until owner authorize; does not arm uploads/AI/email |

**Migrations:** None justified for V1. Content lives in frontend TypeScript. No new tables.

---

## 6) Test strategy

### 6.1 Unit (Vitest)

| Suite | Assert |
|-------|--------|
| `guide-resolver.test.ts` | Given screen + context → expected entry id; placeholders filled; no amount leakage in body |
| `guide-progress.test.ts` | Summary counts → progress chip strings |
| `guide-screen-map.test.ts` | Pathnames map to screens; billing/settings → `workspace_other` |
| `guide-taxonomy.test.ts` | All topic ids covered; every entry has title/body/follow-ups; no forbidden tokens patterns |

### 6.2 Component (Vitest browser / Testing Library)

| Suite | Assert |
|-------|--------|
| `guide-fab` | Default minimized; expands on click; `aria-expanded` |
| `guide-panel` | Esc closes; focus returns; suggested questions render |
| `guide-evidence-link` | Builds correct href; truncates evidence keys |

### 6.3 Design-system fixture

`/design-system/guide` with mock summaries (no tenant secrets) for visual QA of eight topics.

### 6.4 E2E (Playwright — when authorized locally/CI)

| Scenario | Pass criteria |
|----------|---------------|
| Document review | Open Guide → “unmapped” question → explanation + link to filter/doc |
| Readiness blocked | Suggested next step matches `readinessIssueAction` href |
| Keyboard | Open/close via keyboard only |
| No network AI | Intercept: Guide interactions produce **zero** requests to `/ai` or external AI hosts |

### 6.5 Safety regression checks

- Snapshot Guide rendered bodies for fixtures containing monetary values in context input — bodies must not echo amounts.  
- Confirm Guide tree includes no `submitExtractionReview` / diagnostic start buttons.

---

## 7) Estimated implementation effort

| Workstream | Estimate | Notes |
|------------|----------|-------|
| Scaffold provider/FAB/panel + a11y shell | 1.0–1.5 d | Mount in `WorkspaceShell`; dialog/sheet responsive |
| Taxonomy + resolver + screen map (8 topics) | 1.5–2.0 d | Copy + safe placeholders |
| Document-review context wiring | 1.0–1.5 d | Summary + filters + evidence links |
| Readiness + diagnostics + report wiring | 1.0–1.5 d | Reuse presentation libs |
| Design-system page + unit/component tests | 0.5–1.0 d | |
| Playwright smoke + flag gating | 0.5 d | |
| **Total** | **5–8 engineer-days** | Single frontend engineer; no backend unless later authorized |

**Out of estimate:** PDF bbox viewer, LLM assist, backend Guide API, localization beyond EN, product analytics platform.

---

## 8) Phased delivery plan (for future authorize)

| Phase | Deliverable | Gate |
|-------|-------------|------|
| **P0** | Blueprint (this doc) | Owner review |
| **P1** | Guide chrome + taxonomy + design-system + feature flag **off** | Code review; no prod enable |
| **P2** | Wire document review + readiness | Unit/component PASS |
| **P3** | Wire diagnostics BHS + reports | E2E smoke PASS |
| **P4** | Owner authorize prod flag enable | Separate authorize phrase |

Suggested future authorize (not issued):

```text
AUTHORIZE OPERO GUIDE V1 IMPLEMENTATION
scope=apps/web_only
mode=deterministic_no_llm
feature_flag=default_off
migrations=none
pilot_scope=unchanged
ai=remain_disabled
```

```text
AUTHORIZE OPERO GUIDE V1 PRODUCTION ENABLE
feature_flag=NEXT_PUBLIC_GUIDE_V1
environments=production
safety_checks=PASS
```

---

## 9) Explicit exclusions checklist

| Restriction | Held in blueprint |
|-------------|-------------------|
| Do not modify production | **Yes** — docs only |
| Do not deploy | **Yes** |
| Do not introduce migrations unless justified | **None justified** |
| Do not activate AI | **Yes** |
| Do not change restricted-pilot scope | **Yes** |

---

## Final

| Deliverable item | Status |
|------------------|--------|
| Component architecture | **Defined** |
| Review-screen integration points | **Mapped** |
| Explanation-content model | **Defined** |
| Interaction design | **Defined** |
| Security boundaries | **Defined** |
| Test strategy | **Defined** |
| Estimated implementation effort | **5–8 engineer-days** |
| Implementation / deploy | **NOT STARTED** |

**STOP FOR OWNER REVIEW.**
