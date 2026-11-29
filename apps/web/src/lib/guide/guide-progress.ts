/**
 * Pure progress helpers for Guide chrome (counts / status labels only).
 */

import type { ExtractionReviewSummary } from "../extraction-review-presentation";
import { readinessStatusPresentation } from "../readiness-presentation";
import type { GuideScreenContext } from "./guide-context";

export type GuideProgressSummary = {
  chip: string;
  detail?: string;
  liveMessage: string;
};

export function formatExtractionProgressChip(summary: ExtractionReviewSummary): string {
  return `Review progress: ${summary.confirmed} confirmed · ${summary.pendingMonetary} pending · ${summary.unmappedMonetary} unmapped`;
}

export function summarizeGuideProgress(context: GuideScreenContext | null): GuideProgressSummary | null {
  if (!context) return null;

  if (context.summary) {
    const chip = formatExtractionProgressChip(context.summary);
    return {
      chip,
      detail:
        context.summary.scaleConfirmationRequired > 0
          ? `${context.summary.scaleConfirmationRequired} require scale confirmation`
          : undefined,
      liveMessage: chip,
    };
  }

  if (context.readinessStatus) {
    const presentation = readinessStatusPresentation(String(context.readinessStatus));
    const chip = `Readiness: ${presentation.headline}`;
    const pass = context.checklistPassCount ?? 0;
    const fail = context.checklistFailCount ?? 0;
    const detail =
      context.checklistPassCount != null || context.checklistFailCount != null
        ? `Checklist ${pass} passed · ${fail} failed`
        : presentation.explanation;
    return { chip, detail, liveMessage: `${chip}. ${detail}` };
  }

  if (context.healthScoreKind) {
    const chip = `Business Health Score: ${context.healthScoreKind}`;
    return {
      chip,
      detail: context.includedDimensionLabels?.length
        ? `Included: ${context.includedDimensionLabels.join(", ")}`
        : undefined,
      liveMessage: chip,
    };
  }

  if (context.reportStatus) {
    const chip = `Report status: ${context.reportStatus}`;
    return {
      chip,
      detail: context.hasLimitations ? "Limitations are present on this report" : undefined,
      liveMessage: chip,
    };
  }

  return {
    chip: "Opero Guide · contextual help",
    liveMessage: "Opero Guide is ready with contextual help for this screen.",
  };
}
