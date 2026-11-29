/**
 * Pathname → GuideScreenId + default topic ordering.
 */

import type { GuideScreenId, GuideTopicId } from "./guide-context";

export type GuideScreenMapResult = {
  screen: GuideScreenId;
  defaultTopics: GuideTopicId[];
};

const DOCUMENT_REVIEW_TOPICS: GuideTopicId[] = [
  "extracted_figures",
  "human_confirmation",
  "unmapped_entities",
  "low_confidence",
  "statement_metadata",
];

/**
 * Map an organization-scoped pathname to a Guide screen.
 * Billing / members / settings / AI pages resolve to workspace_other
 * (generic help only — Guide must not claim to be the AI narrator).
 */
export function mapPathnameToGuideScreen(pathname: string): GuideScreenMapResult {
  const path = pathname.split("?")[0] ?? pathname;

  if (/\/organizations\/[^/]+\/documents\/[^/]+\/?$/.test(path)) {
    return { screen: "document_review", defaultTopics: DOCUMENT_REVIEW_TOPICS };
  }
  if (/\/organizations\/[^/]+\/documents\/?$/.test(path)) {
    return {
      screen: "documents_list",
      defaultTopics: ["extracted_figures", "human_confirmation", "statement_metadata"],
    };
  }
  if (/\/organizations\/[^/]+\/diagnostics\/[^/]+\/?$/.test(path)) {
    return {
      screen: "diagnostic_run",
      defaultTopics: ["bhs_dimensions", "xray_readiness", "extracted_figures"],
    };
  }
  if (/\/organizations\/[^/]+\/diagnostics\/?$/.test(path)) {
    return {
      screen: "diagnostics_list",
      defaultTopics: ["bhs_dimensions", "xray_readiness"],
    };
  }
  if (/\/organizations\/[^/]+\/readiness\/?$/.test(path)) {
    return {
      screen: "readiness",
      defaultTopics: ["xray_readiness", "human_confirmation", "unmapped_entities"],
    };
  }
  if (/\/organizations\/[^/]+\/reconciliations\/?$/.test(path)) {
    return {
      screen: "reconciliations",
      defaultTopics: ["xray_readiness", "extracted_figures"],
    };
  }
  if (/\/organizations\/[^/]+\/reports\/[^/]+(?:\/|$)/.test(path)) {
    return {
      screen: "report_detail",
      defaultTopics: ["report_interpretation", "bhs_dimensions", "xray_readiness"],
    };
  }
  if (/\/organizations\/[^/]+\/reports\/?$/.test(path)) {
    return {
      screen: "reports_list",
      defaultTopics: ["report_interpretation", "xray_readiness"],
    };
  }

  return {
    screen: "workspace_other",
    defaultTopics: ["extracted_figures", "xray_readiness", "report_interpretation"],
  };
}

/**
 * Reorder default topics based on live context signals
 * (unmapped filter, blocked readiness, soft scale attention, etc.).
 */
export function prioritizeTopicsForContext(
  defaultTopics: readonly GuideTopicId[],
  context: {
    preferredFilter?: string | null;
    readinessStatus?: string | null;
    unmappedMonetary?: number | null;
    scaleConfidenceAttention?: number | null;
    pendingMonetary?: number | null;
    healthScoreKind?: string | null;
  },
): GuideTopicId[] {
  const boosted: GuideTopicId[] = [];

  if (context.preferredFilter === "unmapped_monetary" || (context.unmappedMonetary ?? 0) > 0) {
    boosted.push("unmapped_entities");
  }
  if (
    context.preferredFilter === "scale_issues" ||
    (context.scaleConfidenceAttention ?? 0) > 0
  ) {
    boosted.push("low_confidence");
  }
  if (
    context.preferredFilter === "needs_financial_review" ||
    (context.pendingMonetary ?? 0) > 0
  ) {
    boosted.push("human_confirmation");
  }
  if (context.readinessStatus === "BLOCKED") {
    boosted.push("xray_readiness");
  }
  if (
    context.healthScoreKind === "withheld" ||
    context.healthScoreKind === "unavailable" ||
    context.healthScoreKind === "pending"
  ) {
    boosted.push("bhs_dimensions");
  }

  const seen = new Set<GuideTopicId>();
  const ordered: GuideTopicId[] = [];
  for (const topic of [...boosted, ...defaultTopics]) {
    if (seen.has(topic)) continue;
    seen.add(topic);
    ordered.push(topic);
  }
  return ordered;
}
