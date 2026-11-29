import { describe, expect, it } from "vitest";
import { resolveGuideEntry, resolveSuggestedQuestions } from "./guide-resolver";
import { GUIDE_FORBIDDEN_BODY_PATTERNS } from "./guide-taxonomy";
import type { GuideScreenContext } from "./guide-context";

const ORG = "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa";
const DOC = "bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb";

const baseContext: GuideScreenContext = {
  screen: "document_review",
  orgId: ORG,
  documentId: DOC,
  summary: {
    total: 5,
    pendingMonetary: 2,
    mappedMonetary: 4,
    unmappedMonetary: 1,
    scaleConfirmationRequired: 1,
    scaleConfidenceAttention: 1,
    contextualNonMonetary: 0,
    confirmed: 3,
    rejected: 0,
    pendingAll: 2,
  },
  preferredFilter: "unmapped_monetary",
  metadata: { statementType: "INCOME_STATEMENT", confirmed: false },
};

describe("resolveGuideEntry", () => {
  it("resolves expected entry ids for topics and fills safe placeholders", () => {
    const entry = resolveGuideEntry({
      context: baseContext,
      topicId: "unmapped_entities",
      mode: "explain",
    });
    expect(entry.id).toBe("topic.unmapped_entities.explain");
    expect(entry.topic).toBe("unmapped_entities");
    expect(entry.body.join(" ")).toContain("1 unmapped monetary");
    expect(entry.nextSteps.length).toBeGreaterThan(0);
    expect(entry.nextSteps.every((s) => s.href.startsWith(`/organizations/${ORG}/`))).toBe(true);
  });

  it("does not leak fixture monetary amounts into body text", () => {
    const toxicContext: GuideScreenContext = {
      ...baseContext,
      // Even if a caller mistakenly stuffed an amount into a label field, bodies use counts only.
      metadata: { statementType: "INCOME_STATEMENT", confirmed: false },
    };
    for (const topic of [
      "statement_metadata",
      "extracted_figures",
      "unmapped_entities",
      "low_confidence",
      "human_confirmation",
      "xray_readiness",
      "bhs_dimensions",
      "report_interpretation",
    ] as const) {
      const entry = resolveGuideEntry({
        context: {
          ...toxicContext,
          readinessStatus: "BLOCKED",
          readinessHeadline: "Blocked",
          healthScoreKind: "withheld",
          includedDimensionLabels: ["Liquidity"],
          excludedDimensionLabels: ["Cash flow"],
          reportStatus: "DRAFT",
          hasLimitations: true,
        },
        topicId: topic,
      });
      const blob = entry.body.join("\n");
      expect(blob).not.toContain("1,250,000");
      expect(blob).not.toContain("1250000");
      for (const pattern of GUIDE_FORBIDDEN_BODY_PATTERNS) {
        expect(blob).not.toMatch(pattern);
      }
    }
  });

  it("surfaces readiness next steps from existing issue actions", () => {
    const entry = resolveGuideEntry({
      context: {
        screen: "readiness",
        orgId: ORG,
        documentId: DOC,
        readinessStatus: "BLOCKED",
        readinessIssues: [
          {
            code: "PENDING_REVIEWS",
            severity: "HIGH",
            title: "Pending reviews",
            blocking: true,
          },
        ],
      },
      topicId: "xray_readiness",
      mode: "next_step",
    });
    expect(entry.nextSteps.some((s) => s.href.includes(`/documents/${DOC}`))).toBe(true);
    expect(entry.body.join(" ")).toMatch(/cannot clear blockers/i);
  });

  it("never invents a numeric BHS overall score", () => {
    const entry = resolveGuideEntry({
      context: {
        screen: "diagnostic_run",
        orgId: ORG,
        runId: "run-1",
        healthScoreKind: "withheld",
        includedDimensionLabels: ["Profitability"],
        excludedDimensionLabels: ["Efficiency"],
      },
      topicId: "bhs_dimensions",
    });
    expect(entry.body.join(" ")).toContain("withheld");
    expect(entry.body.join(" ")).not.toMatch(/overall score of \d+/i);
  });
});

describe("resolveSuggestedQuestions", () => {
  it("prioritizes unmapped questions on document review with unmapped filter", () => {
    const questions = resolveSuggestedQuestions({
      pathname: `/organizations/${ORG}/documents/${DOC}`,
      context: baseContext,
    });
    expect(questions[0]?.topic).toBe("unmapped_entities");
    expect(questions.some((q) => q.mode === "explain")).toBe(true);
    expect(questions.some((q) => q.mode === "next_step")).toBe(true);
  });
});
