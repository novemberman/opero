import { describe, expect, it } from "vitest";
import {
  GUIDE_FORBIDDEN_BODY_PATTERNS,
  GUIDE_TAXONOMY,
  GUIDE_TOPIC_IDS,
} from "./guide-taxonomy";

describe("guide taxonomy", () => {
  it("covers all eight topic ids", () => {
    expect(GUIDE_TOPIC_IDS).toHaveLength(8);
    for (const id of GUIDE_TOPIC_IDS) {
      expect(GUIDE_TAXONOMY[id]).toBeDefined();
      expect(GUIDE_TAXONOMY[id].topic).toBe(id);
      expect(GUIDE_TAXONOMY[id].title.length).toBeGreaterThan(0);
      expect(GUIDE_TAXONOMY[id].bodyTemplates.length).toBeGreaterThan(0);
      expect(GUIDE_TAXONOMY[id].suggestedFollowUps.length).toBeGreaterThan(0);
      expect(GUIDE_TAXONOMY[id].defaultQuestions.length).toBeGreaterThan(0);
    }
  });

  it("does not embed forbidden amount or AI provider tokens in templates", () => {
    for (const entry of Object.values(GUIDE_TAXONOMY)) {
      const blob = [...entry.bodyTemplates, ...entry.suggestedFollowUps, entry.willNotDo ?? ""].join(
        "\n",
      );
      for (const pattern of GUIDE_FORBIDDEN_BODY_PATTERNS) {
        expect(blob).not.toMatch(pattern);
      }
    }
  });
});
