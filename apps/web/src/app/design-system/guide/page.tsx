"use client";

/**
 * Design-system fixture for Opero Guide V1.
 * Mock summaries only — no tenant secrets, no LLM, flag forced on.
 */
import { useMemo, useState } from "react";
import { GuideProvider } from "../../../components/guide";
import { DocumentReviewGuideBridge } from "../../../components/guide/guide-context-bridge";
import { Badge, Button } from "../../../components/ui";
import type { ExtractionReviewLine } from "../../../lib/extraction-review-presentation";
import {
  GUIDE_TOPIC_IDS,
  GUIDE_TAXONOMY,
} from "../../../lib/guide/guide-taxonomy";
import { resolveGuideEntry } from "../../../lib/guide/guide-resolver";

const ORG = "00000000-0000-4000-8000-000000000001";
const DOC = "00000000-0000-4000-8000-000000000002";

const fixtureLines: ExtractionReviewLine[] = [
  {
    id: "line-1",
    concept: "REVENUE",
    labelRaw: "Revenue",
    reviewStatus: "CONFIRMED",
    quality: "HIGH",
    quantityClass: "MONETARY",
  },
  {
    id: "line-2",
    concept: "UNMAPPED",
    labelRaw: "Other income",
    reviewStatus: "PENDING",
    quality: "MEDIUM",
    quantityClass: "MONETARY",
    scaleConfidence: "LOW",
  },
  {
    id: "line-3",
    concept: "COST_OF_GOODS_SOLD",
    labelRaw: "Cost of goods sold",
    reviewStatus: "PENDING",
    quality: "HIGH",
    quantityClass: "MONETARY",
    unitScaleRequiresReview: true,
  },
];

export default function GuideDesignSystemPage() {
  const [topicIndex, setTopicIndex] = useState(0);
  const topic = GUIDE_TOPIC_IDS[topicIndex] ?? "extracted_figures";

  const preview = useMemo(
    () =>
      resolveGuideEntry({
        context: {
          screen: "document_review",
          orgId: ORG,
          documentId: DOC,
          summary: {
            total: 3,
            pendingMonetary: 2,
            mappedMonetary: 2,
            unmappedMonetary: 1,
            scaleConfirmationRequired: 1,
            scaleConfidenceAttention: 1,
            contextualNonMonetary: 0,
            confirmed: 1,
            rejected: 0,
            pendingAll: 2,
          },
          preferredFilter: "unmapped_monetary",
          readinessStatus: "BLOCKED",
          readinessHeadline: "Blocked",
          healthScoreKind: "withheld",
          includedDimensionLabels: ["Profitability", "Liquidity"],
          excludedDimensionLabels: ["Cash flow"],
          reportStatus: "DRAFT",
          hasLimitations: true,
          metadata: { statementType: "INCOME_STATEMENT", confirmed: false },
        },
        topicId: topic,
        mode: "explain",
      }),
    [topic],
  );

  return (
    <GuideProvider orgId={ORG} forceEnabled>
      <DocumentReviewGuideBridge
        orgId={ORG}
        documentId={DOC}
        lines={fixtureLines}
        preferredFilter="unmapped_monetary"
        statementType="INCOME_STATEMENT"
      />
      <div className="mx-auto max-w-4xl space-y-8 px-4 py-10" data-testid="guide-design-system">
        <header className="space-y-2">
          <p className="brand-kicker">Design system</p>
          <h1 className="text-3xl text-navy">Opero Guide V1</h1>
          <p className="max-w-2xl text-sm text-text-secondary">
            Deterministic floating assistant fixture. Use the Guide FAB (bottom-right) with the
            feature force-enabled on this page. No tenant data and no LLM calls.
          </p>
          <Badge tone="gold">Deterministic help</Badge>
        </header>

        <section className="space-y-3">
          <h2 className="text-lg font-semibold text-navy">Eight-topic taxonomy</h2>
          <div className="flex flex-wrap gap-2">
            {GUIDE_TOPIC_IDS.map((id, index) => (
              <Button
                key={id}
                size="sm"
                variant={index === topicIndex ? "primary" : "secondary"}
                onClick={() => setTopicIndex(index)}
              >
                {GUIDE_TAXONOMY[id].title}
              </Button>
            ))}
          </div>
          <article className="rounded-2xl border border-border bg-surface p-5 shadow-sm">
            <h3 className="font-semibold text-navy">{preview.title}</h3>
            <div className="mt-3 space-y-2 text-sm text-text-secondary">
              {preview.body.map((paragraph) => (
                <p key={paragraph}>{paragraph}</p>
              ))}
            </div>
          </article>
        </section>
      </div>
    </GuideProvider>
  );
}
