import { describe, expect, it } from "vitest";
import { formatExtractionProgressChip, summarizeGuideProgress } from "./guide-progress";

describe("guide progress", () => {
  it("formats extraction progress chips from counts only", () => {
    const chip = formatExtractionProgressChip({
      total: 12,
      pendingMonetary: 3,
      mappedMonetary: 10,
      unmappedMonetary: 1,
      scaleConfirmationRequired: 0,
      scaleConfidenceAttention: 0,
      contextualNonMonetary: 0,
      confirmed: 9,
      rejected: 0,
      pendingAll: 3,
    });
    expect(chip).toBe("Review progress: 9 confirmed · 3 pending · 1 unmapped");
    expect(chip).not.toMatch(/\d{4,}/); // no raw monetary amounts
  });

  it("summarizes readiness and BHS kinds without inventing scores", () => {
    const readiness = summarizeGuideProgress({
      screen: "readiness",
      orgId: "org",
      readinessStatus: "BLOCKED",
      checklistPassCount: 2,
      checklistFailCount: 1,
    });
    expect(readiness?.chip).toMatch(/Blocked/i);
    expect(readiness?.liveMessage).toBeTruthy();

    const bhs = summarizeGuideProgress({
      screen: "diagnostic_run",
      orgId: "org",
      healthScoreKind: "withheld",
      includedDimensionLabels: ["Liquidity"],
    });
    expect(bhs?.chip).toContain("withheld");
    expect(bhs?.chip).not.toMatch(/\b\d{2,3}\b/); // no fabricated overall score
  });
});
