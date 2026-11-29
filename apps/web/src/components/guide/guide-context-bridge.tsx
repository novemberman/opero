"use client";

import { useMemo } from "react";
import {
  summarizeExtractionReview,
  type ExtractionReviewFilterId,
  type ExtractionReviewLine,
} from "../../lib/extraction-review-presentation";
import { resolveHealthScorePresentation } from "../../lib/health-score-presentation";
import { groupChecklist, readinessStatusPresentation } from "../../lib/readiness-presentation";
import { dimensionLabel } from "../../lib/diagnostic-dimensions";
import type { GuideScreenContext } from "../../lib/guide/guide-context";
import { buildDocumentLineEvidenceRef } from "../../lib/guide/guide-evidence";
import { useGuideContext } from "./guide-provider";

/** Publish document-review context for Opero Guide (counts / kinds only). */
export function DocumentReviewGuideBridge({
  orgId,
  documentId,
  lines,
  preferredFilter,
  statementType,
  focusedLineId,
}: {
  orgId: string;
  documentId: string;
  lines: readonly ExtractionReviewLine[];
  preferredFilter?: ExtractionReviewFilterId | null;
  statementType?: string | null;
  focusedLineId?: string | null;
}) {
  const summary = useMemo(() => summarizeExtractionReview(lines), [lines]);
  const evidenceLinks = useMemo(() => {
    if (!focusedLineId) return [];
    const line = lines.find((item) => item.id === focusedLineId);
    if (!line) return [];
    const evidence =
      line.evidence && typeof line.evidence === "object"
        ? (line.evidence as {
            evidenceKey?: string;
            pageNumber?: number | null;
            sheetName?: string | null;
            cellRef?: string | null;
          })
        : null;
    const ref = buildDocumentLineEvidenceRef({
      orgId,
      documentId,
      lineId: line.id,
      label: "Open focused figure",
      pageNumber: evidence?.pageNumber,
      sheetName: evidence?.sheetName,
      cellRef: evidence?.cellRef,
      evidenceKey: evidence?.evidenceKey,
    });
    return ref ? [ref] : [];
  }, [focusedLineId, lines, orgId, documentId]);

  const context = useMemo<GuideScreenContext>(
    () => ({
      screen: "document_review",
      orgId,
      documentId,
      summary,
      preferredFilter: preferredFilter ?? null,
      focusedLineId: focusedLineId ?? null,
      metadata: { statementType: statementType ?? null },
      evidenceLinks,
    }),
    [orgId, documentId, summary, preferredFilter, focusedLineId, statementType, evidenceLinks],
  );

  useGuideContext(context);
  return null;
}

export function ReadinessGuideBridge({
  orgId,
  documentId,
  runId,
  status,
  issues,
  checklist,
}: {
  orgId: string;
  documentId?: string | null;
  runId?: string | null;
  status?: string | null;
  issues?: Array<{ code: string; severity: string; title: string; blocking: boolean }> | null;
  checklist?: Array<{ required: boolean; passed: boolean }> | null;
}) {
  const issueSignature = (issues ?? []).map((i) => `${i.code}:${i.blocking}`).join(",");
  const checklistSignature = (checklist ?? [])
    .map((item) => `${item.required ? "1" : "0"}:${item.passed ? "1" : "0"}`)
    .join(",");

  const context = useMemo<GuideScreenContext>(() => {
    const grouped = checklist ? groupChecklist(checklist) : null;
    const presentation = status ? readinessStatusPresentation(status) : null;
    return {
      screen: "readiness",
      orgId,
      documentId: documentId ?? null,
      runId: runId ?? null,
      readinessStatus: status ?? null,
      readinessHeadline: presentation?.headline ?? null,
      readinessIssues: issues ?? null,
      checklistPassCount:
        grouped != null
          ? grouped.requiredPassed.length + grouped.optionalPassed.length
          : null,
      checklistFailCount:
        grouped != null
          ? grouped.requiredFailed.length + grouped.optionalFailed.length
          : null,
    };
  }, [orgId, documentId, runId, status, issues, checklist, issueSignature, checklistSignature]);

  useGuideContext(context);
  return null;
}

export function DiagnosticRunGuideBridge({
  orgId,
  runId,
  runStatus,
  score,
}: {
  orgId: string;
  runId: string;
  runStatus?: string | null;
  score?: {
    status: string;
    overallScore: number | null;
    limitations?: string[] | null;
    components?: Array<{
      dimension: string;
      weight: number;
      included: boolean;
      score: number | null;
      exclusionReason: string | null;
    }> | null;
  } | null;
}) {
  const scoreSignature = [
    runStatus ?? "",
    score?.status ?? "",
    score?.overallScore ?? "",
    (score?.limitations ?? []).length,
    (score?.components ?? [])
      .map((c) => `${c.dimension}:${c.included ? "1" : "0"}`)
      .join(","),
  ].join("|");

  const context = useMemo<GuideScreenContext>(() => {
    const presentation = resolveHealthScorePresentation({
      runStatus,
      score: score ?? null,
    });
    return {
      screen: "diagnostic_run",
      orgId,
      runId,
      healthScoreKind: presentation.kind,
      includedDimensionLabels: presentation.includedComponents.map((c) =>
        dimensionLabel(c.dimension),
      ),
      excludedDimensionLabels: presentation.excludedComponents.map((c) =>
        dimensionLabel(c.dimension),
      ),
      hasLimitations: (presentation.limitations?.length ?? 0) > 0,
    };
  }, [orgId, runId, runStatus, score, scoreSignature]);

  useGuideContext(context);
  return null;
}

export function ReportGuideBridge({
  orgId,
  reportId,
  reportStatus,
  hasLimitations,
  readinessStatus,
}: {
  orgId: string;
  reportId: string;
  reportStatus?: string | null;
  hasLimitations?: boolean | null;
  readinessStatus?: string | null;
}) {
  const context = useMemo<GuideScreenContext>(
    () => ({
      screen: "report_detail",
      orgId,
      reportId,
      reportStatus: reportStatus ?? null,
      hasLimitations: hasLimitations ?? null,
      readinessStatus: readinessStatus ?? null,
    }),
    [orgId, reportId, reportStatus, hasLimitations, readinessStatus],
  );

  useGuideContext(context);
  return null;
}
