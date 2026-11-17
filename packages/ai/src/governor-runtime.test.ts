import { describe, expect, it } from "vitest";
import {
  assertLiveAiGovernorRuntimeAvailable,
  liveOpenAiRequiresAcceptanceGovernor,
} from "./governor-runtime.js";

describe("governor runtime", () => {
  it("asserts governor exports are present in this package build", () => {
    expect(() => assertLiveAiGovernorRuntimeAvailable()).not.toThrow();
  });

  it("requires acceptance only for openai", () => {
    expect(liveOpenAiRequiresAcceptanceGovernor("openai")).toBe(true);
    expect(liveOpenAiRequiresAcceptanceGovernor("OPENAI")).toBe(true);
    expect(liveOpenAiRequiresAcceptanceGovernor("mock")).toBe(false);
    expect(liveOpenAiRequiresAcceptanceGovernor(undefined)).toBe(false);
  });
});
