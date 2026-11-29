import { z } from "zod";

export const OS_QUEUE = "os" as const;
export const OS_MONITORING_PULSE_JOB = "os.monitoring.pulse" as const;

export const osMonitoringPulsePayloadSchema = z.object({
  organizationId: z.string().uuid(),
  requestedByUserId: z.string().uuid().optional(),
  reason: z.enum(["scheduled", "manual", "status_refresh"]).default("scheduled"),
});

export type OsMonitoringPulsePayload = z.infer<typeof osMonitoringPulsePayloadSchema>;

export const osMonitoringPulseSnapshotSchema = z.object({
  generatedAt: z.string().datetime(),
  tone: z.enum(["healthy", "attention", "critical", "unknown"]),
  headline: z.string(),
  documentsNeedingReview: z.number().int().nonnegative(),
  readinessStatus: z.string().nullable(),
  latestDiagnosticStatus: z.string().nullable(),
  latestScoreStatus: z.string().nullable(),
  latestOverallScore: z.number().nullable(),
  openReconciliations: z.number().int().nonnegative(),
  subscriptionStatus: z.string().nullable(),
  planCode: z.string().nullable(),
});

export type OsMonitoringPulseSnapshot = z.infer<typeof osMonitoringPulseSnapshotSchema>;

export const osStatusResponseSchema = z.object({
  hasActiveOs: z.boolean(),
  subscription: z
    .object({
      id: z.string().uuid(),
      status: z.string(),
      planCode: z.string(),
      planName: z.string(),
      currentPeriodStart: z.string().datetime().nullable(),
      currentPeriodEnd: z.string().datetime().nullable(),
      graceUntil: z.string().datetime().nullable(),
      cancelAtPeriodEnd: z.boolean(),
    })
    .nullable(),
  seats: z.object({
    limit: z.number().int().positive().nullable(),
    used: z.number().int().nonnegative(),
    members: z.number().int().nonnegative(),
    pendingInvites: z.number().int().nonnegative(),
    remaining: z.number().int().nullable(),
  }),
  monitoring: z.object({
    dailyLimit: z.number().int().nonnegative().nullable(),
    pulsesUsedToday: z.number().int().nonnegative(),
    remainingToday: z.number().int().nullable(),
    latest: osMonitoringPulseSnapshotSchema.nullable(),
  }),
  xray: z.object({
    canGenerateReport: z.boolean(),
    canAccessFullReport: z.boolean(),
    canDownloadPdf: z.boolean(),
  }),
});

export type OsStatusResponse = z.infer<typeof osStatusResponseSchema>;

export type OsPulseInputFacts = {
  hasActiveOs: boolean;
  subscriptionStatus: string | null;
  planCode: string | null;
  documentsNeedingReview: number;
  readinessStatus: string | null;
  latestDiagnosticStatus: string | null;
  latestScoreStatus: string | null;
  latestOverallScore: number | null;
  openReconciliations: number;
  generatedAt?: Date;
};

/** Deterministic monitoring pulse from already-loaded org facts (no LLM). */
export function buildOsMonitoringPulseSnapshot(
  facts: OsPulseInputFacts,
): OsMonitoringPulseSnapshot {
  const generatedAt = (facts.generatedAt ?? new Date()).toISOString();

  let tone: OsMonitoringPulseSnapshot["tone"] = "healthy";
  let headline = "Opero OS looks healthy.";

  if (!facts.hasActiveOs) {
    tone = "critical";
    headline = "Opero OS subscription required.";
  } else if (
    facts.readinessStatus === "BLOCKED" ||
    facts.documentsNeedingReview > 0 ||
    facts.openReconciliations > 0
  ) {
    tone = "attention";
    headline =
      facts.documentsNeedingReview > 0
        ? `${facts.documentsNeedingReview} document(s) need review.`
        : facts.openReconciliations > 0
          ? `${facts.openReconciliations} reconciliation(s) still open.`
          : "Readiness is blocked — resolve X-Ray gates.";
  } else if (facts.latestScoreStatus === "INSUFFICIENT_DATA") {
    tone = "attention";
    headline = "Latest diagnostic has insufficient data.";
  } else if (facts.latestDiagnosticStatus === "FAILED") {
    tone = "critical";
    headline = "Latest diagnostic run failed.";
  } else if (!facts.latestDiagnosticStatus) {
    tone = "unknown";
    headline = "No diagnostic runs yet — start with X-Ray documents.";
  }

  return {
    generatedAt,
    tone,
    headline,
    documentsNeedingReview: facts.documentsNeedingReview,
    readinessStatus: facts.readinessStatus,
    latestDiagnosticStatus: facts.latestDiagnosticStatus,
    latestScoreStatus: facts.latestScoreStatus,
    latestOverallScore: facts.latestOverallScore,
    openReconciliations: facts.openReconciliations,
    subscriptionStatus: facts.subscriptionStatus,
    planCode: facts.planCode,
  };
}
