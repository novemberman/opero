/**
 * Read-only screen context published into GuideProvider.
 * Counts, status enums, presentation kinds, and opaque IDs only —
 * never raw amounts, snippets, or free-form model dumps.
 */

import type { ExtractionReviewFilterId } from "../extraction-review-presentation";
import type { ExtractionReviewSummary } from "../extraction-review-presentation";
import type { HealthScoreKind } from "../health-score-presentation";
import type { ReadinessStatus } from "../readiness-presentation";

export type GuideScreenId =
  | "documents_list"
  | "document_review"
  | "diagnostics_list"
  | "diagnostic_run"
  | "readiness"
  | "reconciliations"
  | "reports_list"
  | "report_detail"
  | "workspace_other";

export type GuideTopicId =
  | "statement_metadata"
  | "extracted_figures"
  | "unmapped_entities"
  | "low_confidence"
  | "human_confirmation"
  | "xray_readiness"
  | "bhs_dimensions"
  | "report_interpretation";

export type GuideInteractionMode = "explain" | "understand" | "next_step";

export type GuideEvidenceRef = {
  label: string;
  /** In-app route only — must stay under the current org path. */
  href: string;
  pageNumber?: number | null;
  sheetName?: string | null;
  cellRef?: string | null;
  /** Truncated opaque key — never a raw financial amount. */
  evidenceKeyTruncated?: string;
};

export type GuideNextStep = {
  label: string;
  href: string;
  reason: string;
};

export type GuideEntry = {
  id: string;
  topic: GuideTopicId;
  title: string;
  body: string[];
  suggestedFollowUps: string[];
  evidenceLinks: GuideEvidenceRef[];
  nextSteps: GuideNextStep[];
  progressHint?: string;
};

export type GuideReadinessIssueSnapshot = {
  code: string;
  severity: string;
  title: string;
  blocking: boolean;
};

export type GuideScreenContext = {
  screen: GuideScreenId;
  orgId: string;
  documentId?: string | null;
  runId?: string | null;
  reportId?: string | null;
  summary?: ExtractionReviewSummary | null;
  preferredFilter?: ExtractionReviewFilterId | null;
  focusedLineId?: string | null;
  metadata?: {
    confirmed?: boolean | null;
    statementType?: string | null;
  } | null;
  readinessStatus?: ReadinessStatus | string | null;
  readinessHeadline?: string | null;
  readinessIssues?: GuideReadinessIssueSnapshot[] | null;
  checklistPassCount?: number | null;
  checklistFailCount?: number | null;
  healthScoreKind?: HealthScoreKind | null;
  includedDimensionLabels?: string[] | null;
  excludedDimensionLabels?: string[] | null;
  reportStatus?: string | null;
  hasLimitations?: boolean | null;
  /** Opaque evidence refs already authorized for the current page. */
  evidenceLinks?: GuideEvidenceRef[] | null;
};

export type GuideSuggestedQuestion = {
  id: string;
  topic: GuideTopicId;
  label: string;
  mode: GuideInteractionMode;
};
