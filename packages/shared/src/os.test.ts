import { describe, expect, it } from "vitest";
import { buildOsMonitoringPulseSnapshot } from "./os";

describe("buildOsMonitoringPulseSnapshot", () => {
  it("marks missing OS subscription as critical", () => {
    const pulse = buildOsMonitoringPulseSnapshot({
      hasActiveOs: false,
      subscriptionStatus: null,
      planCode: null,
      documentsNeedingReview: 0,
      readinessStatus: null,
      latestDiagnosticStatus: null,
      latestScoreStatus: null,
      latestOverallScore: null,
      openReconciliations: 0,
    });
    expect(pulse.tone).toBe("critical");
    expect(pulse.headline).toMatch(/subscription required/i);
  });

  it("flags documents needing review as attention", () => {
    const pulse = buildOsMonitoringPulseSnapshot({
      hasActiveOs: true,
      subscriptionStatus: "ACTIVE",
      planCode: "OS_STARTER",
      documentsNeedingReview: 2,
      readinessStatus: "READY",
      latestDiagnosticStatus: "SUCCEEDED",
      latestScoreStatus: "SCORED",
      latestOverallScore: 70,
      openReconciliations: 0,
    });
    expect(pulse.tone).toBe("attention");
    expect(pulse.headline).toMatch(/2 document/);
  });

  it("reports healthy when OS active and X-Ray quiet", () => {
    const pulse = buildOsMonitoringPulseSnapshot({
      hasActiveOs: true,
      subscriptionStatus: "ACTIVE",
      planCode: "OS_GROWTH",
      documentsNeedingReview: 0,
      readinessStatus: "READY",
      latestDiagnosticStatus: "SUCCEEDED",
      latestScoreStatus: "SCORED",
      latestOverallScore: 72,
      openReconciliations: 0,
    });
    expect(pulse.tone).toBe("healthy");
    expect(pulse.planCode).toBe("OS_GROWTH");
  });
});
