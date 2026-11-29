/**
 * Pure guide resolver: (screen, context, question/topic) → GuideEntry.
 * Deterministic templates + presentation libs only. No network. No LLM.
 */

import { dimensionBlurb, dimensionLabel } from "../diagnostic-dimensions";
import { readinessIssueAction, readinessStatusPresentation } from "../readiness-presentation";
import type {
  GuideEntry,
  GuideInteractionMode,
  GuideScreenContext,
  GuideSuggestedQuestion,
  GuideTopicId,
} from "./guide-context";
import { filterAuthorizedEvidenceLinks, filterAuthorizedNextSteps } from "./guide-evidence";
import { summarizeGuideProgress } from "./guide-progress";
import {
  mapPathnameToGuideScreen,
  prioritizeTopicsForContext,
} from "./guide-screen-map";
import { GUIDE_TAXONOMY } from "./guide-taxonomy";

export type ResolveGuideInput = {
  pathname?: string | null;
  context: GuideScreenContext;
  topicId?: GuideTopicId | null;
  questionId?: string | null;
  mode?: GuideInteractionMode | null;
};

function pluralVerb(count: number): string {
  return count === 1 ? "is" : "are";
}

function fillPlaceholders(template: string, context: GuideScreenContext): string {
  const summary = context.summary;
  const pendingCount = summary?.pendingMonetary ?? 0;
  const confirmedCount = summary?.confirmed ?? 0;
  const unmappedCount = summary?.unmappedMonetary ?? 0;
  const scaleAttentionCount = summary?.scaleConfidenceAttention ?? 0;
  const scaleRequiredCount = summary?.scaleConfirmationRequired ?? 0;

  const readiness =
    context.readinessStatus != null
      ? readinessStatusPresentation(String(context.readinessStatus))
      : null;

  const statementType = context.metadata?.statementType?.trim() || "";
  const included = context.includedDimensionLabels?.filter(Boolean) ?? [];
  const excluded = context.excludedDimensionLabels?.filter(Boolean) ?? [];
  const hasLimitations = context.hasLimitations === true;

  const replacements: Record<string, string> = {
    pendingCount: String(pendingCount),
    confirmedCount: String(confirmedCount),
    unmappedCount: String(unmappedCount),
    unmappedCountVerb: pluralVerb(unmappedCount),
    scaleAttentionCount: String(scaleAttentionCount),
    scaleAttentionVerb: pluralVerb(scaleAttentionCount),
    scaleRequiredCount: String(scaleRequiredCount),
    dimensionLabel: included[0] ?? "Liquidity",
    readinessHeadline:
      context.readinessHeadline?.trim() || readiness?.headline || "Not assessed yet",
    readinessStatus: String(context.readinessStatus ?? "unknown"),
    healthScoreKind: String(context.healthScoreKind ?? "unavailable"),
    includedDimensions: included.length > 0 ? included.join(", ") : "none listed",
    excludedDimensions: excluded.length > 0 ? excluded.join(", ") : "none listed",
    reportStatus: String(context.reportStatus ?? "unknown"),
    statementType,
    statementTypeSuffix: statementType ? ` (${statementType})` : "",
    checklistPassCount: String(context.checklistPassCount ?? 0),
    checklistFailCount: String(context.checklistFailCount ?? 0),
    limitationsSuffix: hasLimitations ? " (limitations are present)" : "",
  };

  return template.replace(/\{([a-zA-Z]+)\}/g, (_, key: string) => replacements[key] ?? "");
}

function topicFromQuestionId(questionId: string | null | undefined): GuideTopicId | null {
  if (!questionId) return null;
  for (const entry of Object.values(GUIDE_TAXONOMY)) {
    if (entry.defaultQuestions.some((q) => q.id === questionId)) {
      return entry.topic;
    }
    if (questionId.includes(entry.topic)) return entry.topic;
  }
  return null;
}

function resolveTopicId(input: ResolveGuideInput): GuideTopicId {
  if (input.topicId && input.topicId in GUIDE_TAXONOMY) return input.topicId;
  const fromQuestion = topicFromQuestionId(input.questionId);
  if (fromQuestion) return fromQuestion;

  const mapped = input.pathname
    ? mapPathnameToGuideScreen(input.pathname)
    : { screen: input.context.screen, defaultTopics: [] as GuideTopicId[] };

  const prioritized = prioritizeTopicsForContext(mapped.defaultTopics.length
    ? mapped.defaultTopics
    : Object.keys(GUIDE_TAXONOMY) as GuideTopicId[], {
    preferredFilter: input.context.preferredFilter,
    readinessStatus: input.context.readinessStatus,
    unmappedMonetary: input.context.summary?.unmappedMonetary,
    scaleConfidenceAttention: input.context.summary?.scaleConfidenceAttention,
    pendingMonetary: input.context.summary?.pendingMonetary,
    healthScoreKind: input.context.healthScoreKind,
  });

  return prioritized[0] ?? "extracted_figures";
}

function buildNextSteps(topic: GuideTopicId, context: GuideScreenContext) {
  const orgId = context.orgId;
  const steps: GuideEntry["nextSteps"] = [];

  if (context.documentId) {
    steps.push({
      label: "Open document review",
      href: `/organizations/${orgId}/documents/${context.documentId}`,
      reason: "Continue reviewing extracted figures and metadata on this document.",
    });
    if (topic === "unmapped_entities") {
      steps.push({
        label: "Filter unmapped monetary",
        href: `/organizations/${orgId}/documents/${context.documentId}#extracted-figures`,
        reason: "Use the Unmapped monetary filter in the inventory.",
      });
    }
    if (topic === "human_confirmation" || topic === "extracted_figures") {
      steps.push({
        label: "Review pending figures",
        href: `/organizations/${orgId}/documents/${context.documentId}#extracted-figures`,
        reason: "Confirm figures only from the extraction review controls.",
      });
    }
  } else if (topic === "statement_metadata" || topic === "extracted_figures") {
    steps.push({
      label: "Go to documents",
      href: `/organizations/${orgId}/documents`,
      reason: "Open a document to review metadata and extracted figures.",
    });
  }

  if (topic === "xray_readiness" || context.screen === "readiness") {
    steps.push({
      label: "Open readiness",
      href: `/organizations/${orgId}/readiness`,
      reason: "Inspect checklist items and blocking issues.",
    });
    for (const issue of context.readinessIssues ?? []) {
      const action = readinessIssueAction(
        {
          code: issue.code,
          severity: issue.severity,
          title: issue.title,
          detail: issue.title,
          blocking: issue.blocking,
        },
        {
          orgId,
          documentIds: context.documentId ? [context.documentId] : [],
          diagnosticRunId: context.runId ?? null,
        },
      );
      if (action) {
        steps.push({
          label: action.label,
          href: action.href,
          reason: action.reason,
        });
      }
    }
  }

  if (topic === "bhs_dimensions") {
    if (context.runId) {
      steps.push({
        label: "Open diagnostic run",
        href: `/organizations/${orgId}/diagnostics/${context.runId}`,
        reason: "Inspect dimension components and eligibility from the run detail.",
      });
    } else {
      steps.push({
        label: "Open diagnostics",
        href: `/organizations/${orgId}/diagnostics`,
        reason: "Choose a diagnostic run to inspect Business Health Score dimensions.",
      });
    }
  }

  if (topic === "report_interpretation") {
    if (context.reportId) {
      steps.push({
        label: "Stay on report",
        href: `/organizations/${orgId}/reports/${context.reportId}`,
        reason: "Review sections, limitations, and disclosures on this report.",
      });
    } else {
      steps.push({
        label: "Open reports",
        href: `/organizations/${orgId}/reports`,
        reason: "Select a report to interpret verified publication content.",
      });
    }
  }

  return filterAuthorizedNextSteps(steps, orgId);
}

function appendModeGuidance(
  body: string[],
  mode: GuideInteractionMode,
  topic: GuideTopicId,
  context: GuideScreenContext,
): string[] {
  if (mode === "understand") {
    if (topic === "bhs_dimensions") {
      const labels = context.includedDimensionLabels?.length
        ? context.includedDimensionLabels
        : ["profitability", "liquidity", "leverage", "efficiency", "cash_flow"].map(dimensionLabel);
      const blurbs = labels.slice(0, 5).map((label) => {
        const key = label.toLowerCase().replace(/\s+/g, "_");
        return `${label}: ${dimensionBlurb(key)}`;
      });
      return [...body, ...blurbs];
    }
    return [
      ...body,
      "Focus on the status counts and presentation kinds on this screen — not on inventing figures.",
    ];
  }
  if (mode === "next_step") {
    return [
      ...body,
      "Next steps below are read-only navigation into existing review workflows. Guide never submits confirmations or starts diagnostics for you.",
    ];
  }
  return body;
}

/**
 * Resolve a deterministic GuideEntry for the current screen context.
 */
export function resolveGuideEntry(input: ResolveGuideInput): GuideEntry {
  const topic = resolveTopicId(input);
  const taxonomy = GUIDE_TAXONOMY[topic];
  const mode: GuideInteractionMode = input.mode ?? "explain";
  const progress = summarizeGuideProgress(input.context);

  let body = taxonomy.bodyTemplates.map((t) => fillPlaceholders(t, input.context));
  body = appendModeGuidance(body, mode, topic, input.context);
  if (taxonomy.willNotDo) {
    body = [...body, taxonomy.willNotDo];
  }

  const evidenceLinks = filterAuthorizedEvidenceLinks(
    input.context.evidenceLinks ?? [],
    input.context.orgId,
  );

  return {
    id: `${taxonomy.id}.${mode}`,
    topic,
    title: taxonomy.title,
    body,
    suggestedFollowUps: taxonomy.suggestedFollowUps,
    evidenceLinks,
    nextSteps: buildNextSteps(topic, input.context),
    progressHint: progress?.chip,
  };
}

/**
 * Suggested questions for the current screen, ordered by contextual priority.
 */
export function resolveSuggestedQuestions(input: {
  pathname?: string | null;
  context: GuideScreenContext;
}): GuideSuggestedQuestion[] {
  const mapped = input.pathname
    ? mapPathnameToGuideScreen(input.pathname)
    : { screen: input.context.screen, defaultTopics: Object.keys(GUIDE_TAXONOMY) as GuideTopicId[] };

  const topics = prioritizeTopicsForContext(mapped.defaultTopics, {
    preferredFilter: input.context.preferredFilter,
    readinessStatus: input.context.readinessStatus,
    unmappedMonetary: input.context.summary?.unmappedMonetary,
    scaleConfidenceAttention: input.context.summary?.scaleConfidenceAttention,
    pendingMonetary: input.context.summary?.pendingMonetary,
    healthScoreKind: input.context.healthScoreKind,
  });

  const questions: GuideSuggestedQuestion[] = [];
  for (const topic of topics) {
    const entry = GUIDE_TAXONOMY[topic];
    for (const q of entry.defaultQuestions) {
      questions.push({
        id: q.id,
        topic: entry.topic,
        label: q.label,
        mode: q.mode,
      });
    }
  }
  return questions;
}
