/**
 * Static explanation taxonomy for Opero Guide V1.
 * Deterministic curated copy only — no LLM, no fabricated scores or amounts.
 */

import type { GuideTopicId } from "./guide-context";

export type GuideTaxonomyEntry = {
  id: string;
  topic: GuideTopicId;
  title: string;
  /** Template paragraphs. Safe placeholders: {pendingCount}, {confirmedCount},
   * {unmappedCount}, {scaleAttentionCount}, {scaleRequiredCount},
   * {dimensionLabel}, {readinessHeadline}, {readinessStatus},
   * {healthScoreKind}, {includedDimensions}, {excludedDimensions},
   * {reportStatus}, {statementType}, {checklistPassCount}, {checklistFailCount}.
   */
  bodyTemplates: string[];
  suggestedFollowUps: string[];
  /** Shown when relevant — Guide never mutates financial state. */
  willNotDo?: string;
  defaultQuestions: Array<{
    id: string;
    label: string;
    mode: "explain" | "understand" | "next_step";
  }>;
};

export const GUIDE_TOPIC_IDS: readonly GuideTopicId[] = [
  "statement_metadata",
  "extracted_figures",
  "unmapped_entities",
  "low_confidence",
  "human_confirmation",
  "xray_readiness",
  "bhs_dimensions",
  "report_interpretation",
] as const;

export const GUIDE_TAXONOMY: Record<GuideTopicId, GuideTaxonomyEntry> = {
  statement_metadata: {
    id: "topic.statement_metadata",
    topic: "statement_metadata",
    title: "Statement metadata",
    bodyTemplates: [
      "Statement metadata covers the period, currency, statement type{statementTypeSuffix}, and related identity fields for this document.",
      "Readiness and diagnostics rely on confirmed metadata so period and currency stay consistent across figures.",
      "Confirming metadata records that a human checked those fields. Guide cannot confirm metadata for you.",
    ],
    suggestedFollowUps: [
      "What happens if the period is wrong?",
      "Where do I confirm currency?",
    ],
    willNotDo: "Guide cannot confirm or edit statement metadata for you.",
    defaultQuestions: [
      {
        id: "q.statement_metadata.why_period",
        label: "Why do I need to confirm the period?",
        mode: "explain",
      },
      {
        id: "q.statement_metadata.next",
        label: "What should I check next on metadata?",
        mode: "next_step",
      },
    ],
  },
  extracted_figures: {
    id: "topic.extracted_figures",
    topic: "extracted_figures",
    title: "Extracted figures",
    bodyTemplates: [
      "Each extracted figure is a labeled line taken from the statement, with a raw value and (when available) a normalized value for review.",
      "Monetary figures can feed diagnostics after they are mapped and confirmed. Contextual or non-monetary lines stay informational.",
      "You currently have {confirmedCount} confirmed and {pendingCount} pending monetary figures in this review inventory.",
    ],
    suggestedFollowUps: [
      "What is the difference between raw and normalized?",
      "Which figures affect diagnostics?",
    ],
    willNotDo: "Guide never invents amounts and never confirms figures for you.",
    defaultQuestions: [
      {
        id: "q.extracted_figures.meaning",
        label: "What does this figure mean?",
        mode: "explain",
      },
      {
        id: "q.extracted_figures.understand",
        label: "How should I read the inventory?",
        mode: "understand",
      },
    ],
  },
  unmapped_entities: {
    id: "topic.unmapped_entities",
    topic: "unmapped_entities",
    title: "Unmapped monetary figures",
    bodyTemplates: [
      "Unmapped monetary lines have not been assigned a financial concept that diagnostics understand.",
      "There {unmappedCountVerb} {unmappedCount} unmapped monetary figure(s) in the current inventory.",
      "Until a figure is mapped and confirmed, it cannot drive diagnostic metrics. Guide cannot map concepts for you.",
    ],
    suggestedFollowUps: [
      "How do I filter to unmapped lines?",
      "Can unmapped lines still appear in reports?",
    ],
    willNotDo: "Guide cannot map or confirm unmapped figures for you.",
    defaultQuestions: [
      {
        id: "q.unmapped_entities.why",
        label: "Why is this unmapped?",
        mode: "explain",
      },
      {
        id: "q.unmapped_entities.next",
        label: "How do I resolve unmapped figures?",
        mode: "next_step",
      },
    ],
  },
  low_confidence: {
    id: "topic.low_confidence",
    topic: "low_confidence",
    title: "Low confidence and soft scale attention",
    bodyTemplates: [
      "Soft scale attention (medium, low, unknown, or ambiguous scale confidence) is informational. It highlights figures worth a second look.",
      "It is distinct from mandatory scale confirmation, which appears when unit scale requires review ({scaleRequiredCount} currently flagged).",
      "There {scaleAttentionVerb} {scaleAttentionCount} figure(s) with soft scale attention. Soft attention never bypasses human confirmation rules.",
    ],
    suggestedFollowUps: [
      "Is low confidence the same as scale confirmation required?",
      "Do soft flags block readiness?",
    ],
    willNotDo: "Guide cannot override confidence or confirm scale for you.",
    defaultQuestions: [
      {
        id: "q.low_confidence.meaning",
        label: "What does low confidence mean?",
        mode: "explain",
      },
      {
        id: "q.low_confidence.understand",
        label: "How should I treat soft scale flags?",
        mode: "understand",
      },
    ],
  },
  human_confirmation: {
    id: "topic.human_confirmation",
    topic: "human_confirmation",
    title: "Human confirmation",
    bodyTemplates: [
      "Only a human CONFIRM action establishes a figure for downstream financial use. Pending and legacy corrected statuses still need explicit confirmation.",
      "Review progress: {confirmedCount} confirmed · {pendingCount} pending monetary · {unmappedCount} unmapped.",
      "Confirm remains exclusive to the figure review controls. Guide never confirms, corrects, or rejects figures.",
    ],
    suggestedFollowUps: [
      "What happens when I confirm?",
      "Why do confirmed figures stay in the inventory?",
    ],
    willNotDo: "Guide cannot confirm this figure for you.",
    defaultQuestions: [
      {
        id: "q.human_confirmation.what_happens",
        label: "What happens when I confirm?",
        mode: "explain",
      },
      {
        id: "q.human_confirmation.next",
        label: "What should I confirm next?",
        mode: "next_step",
      },
    ],
  },
  xray_readiness: {
    id: "topic.xray_readiness",
    topic: "xray_readiness",
    title: "X-Ray readiness",
    bodyTemplates: [
      "Readiness summarizes whether selected evidence is complete enough to report on. Current status: {readinessStatus} — {readinessHeadline}.",
      "Checklist signals in this snapshot: {checklistPassCount} passed · {checklistFailCount} failed (required and optional items as reported by the assessment).",
      "A BLOCKED result stops report creation and publication. Guide never bypasses readiness gates or invents assessment outcomes.",
    ],
    suggestedFollowUps: [
      "Why can’t I generate a report?",
      "What does PARTIALLY_READY mean?",
    ],
    willNotDo: "Guide cannot clear blockers or override readiness for you.",
    defaultQuestions: [
      {
        id: "q.xray_readiness.blocked",
        label: "Why can’t I generate a report?",
        mode: "explain",
      },
      {
        id: "q.xray_readiness.next",
        label: "What is the next readiness action?",
        mode: "next_step",
      },
    ],
  },
  bhs_dimensions: {
    id: "topic.bhs_dimensions",
    topic: "bhs_dimensions",
    title: "Business Health Score dimensions",
    bodyTemplates: [
      "The Business Health Score combines profitability, liquidity, leverage, efficiency, and cash-flow dimensions when the backend declares a run eligible.",
      "Current score presentation kind: {healthScoreKind}. Included: {includedDimensions}. Excluded: {excludedDimensions}.",
      "Guide never invents an overall score or dimension score. Withheld, pending, or unavailable kinds mean no substitute figure is shown.",
    ],
    suggestedFollowUps: [
      "What does liquidity measure?",
      "Why was a dimension excluded?",
    ],
    willNotDo: "Guide cannot calculate or override Business Health Score values.",
    defaultQuestions: [
      {
        id: "q.bhs_dimensions.liquidity",
        label: "What does liquidity measure?",
        mode: "explain",
      },
      {
        id: "q.bhs_dimensions.understand",
        label: "How should I read included vs excluded dimensions?",
        mode: "understand",
      },
    ],
  },
  report_interpretation: {
    id: "topic.report_interpretation",
    topic: "report_interpretation",
    title: "Reading a report",
    bodyTemplates: [
      "Reports summarize reviewed evidence, diagnostics, findings, and disclosures for the selected scope. Current report status: {reportStatus}.",
      "Limitations and quality notes are part of the report{limitationsSuffix}. Treat them as decision-support context, not as an audit opinion.",
      "Opero Guide is deterministic in-app help. It is not the optional AI-generated interpretation narrative and never streams fabricated commentary.",
    ],
    suggestedFollowUps: [
      "How should I read this report?",
      "Where do limitations appear?",
    ],
    willNotDo: "Guide cannot publish, approve, or rewrite report content for you.",
    defaultQuestions: [
      {
        id: "q.report_interpretation.how",
        label: "How should I read this report?",
        mode: "explain",
      },
      {
        id: "q.report_interpretation.next",
        label: "What should I check after opening a report?",
        mode: "next_step",
      },
    ],
  },
};

/** Forbidden content patterns for taxonomy / resolved body safety checks. */
export const GUIDE_FORBIDDEN_BODY_PATTERNS: RegExp[] = [
  /\$\d[\d,]*(?:\.\d+)?/,
  /\bNGN\s*[\d,]+/i,
  /\bopenai\b/i,
  /\banthropic\b/i,
  /\bapi\.openai\b/i,
];
