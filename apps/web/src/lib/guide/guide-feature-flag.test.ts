import { describe, expect, it } from "vitest";
import { isGuideV1Enabled } from "./guide-feature-flag";

describe("isGuideV1Enabled", () => {
  it("defaults OFF when unset", () => {
    expect(isGuideV1Enabled({})).toBe(false);
    expect(isGuideV1Enabled({ NEXT_PUBLIC_GUIDE_V1: "" })).toBe(false);
    expect(isGuideV1Enabled({ NEXT_PUBLIC_GUIDE_V1: "0" })).toBe(false);
    expect(isGuideV1Enabled({ NEXT_PUBLIC_GUIDE_V1: "false" })).toBe(false);
    expect(isGuideV1Enabled({ GUIDE_V1: "1" })).toBe(true);
  });

  it("enables only for explicit truthy values", () => {
    expect(isGuideV1Enabled({ NEXT_PUBLIC_GUIDE_V1: "1" })).toBe(true);
    expect(isGuideV1Enabled({ NEXT_PUBLIC_GUIDE_V1: "true" })).toBe(true);
    expect(isGuideV1Enabled({ NEXT_PUBLIC_GUIDE_V1: "ON" })).toBe(true);
  });
});
