import type { Prisma, PrismaClient } from "@opero/database";
import {
  buildOsMonitoringPulseSnapshot,
  isOsActiveSubscriptionStatus,
  isOsProductCode,
  type OsMonitoringPulseSnapshot,
} from "@opero/shared";

function startOfUtcDay(at: Date): Date {
  return new Date(Date.UTC(at.getUTCFullYear(), at.getUTCMonth(), at.getUTCDate()));
}

export async function runMonitoringPulseForOrganization(
  prisma: PrismaClient,
  input: {
    organizationId: string;
    reason: "scheduled" | "manual" | "status_refresh";
    requestedByUserId?: string;
  },
): Promise<
  | { ok: true; pulse: OsMonitoringPulseSnapshot; skipped?: undefined }
  | { ok: false; skipped: "no_subscription" | "no_limit" | "quota" }
> {
  const at = new Date();
  const subscriptions = await prisma.subscription.findMany({
    where: {
      organizationId: input.organizationId,
      status: { in: ["ACTIVE", "GRACE", "PAST_DUE"] },
    },
    include: { plan: { select: { code: true, name: true } } },
    orderBy: { updatedAt: "desc" },
  });

  const subscription =
    subscriptions.find((row) => {
      if (!isOsProductCode(row.plan.code)) return false;
      if (!isOsActiveSubscriptionStatus(row.status)) return false;
      if (row.status === "GRACE" && row.graceUntil && row.graceUntil.getTime() <= at.getTime()) {
        return false;
      }
      return true;
    }) ?? null;

  if (!subscription) {
    return { ok: false, skipped: "no_subscription" };
  }

  const grant = await prisma.entitlementGrant.findFirst({
    where: {
      organizationId: input.organizationId,
      code: "os.monitoring",
      scopeType: "ORGANIZATION",
      revokedAt: null,
      validFrom: { lte: at },
      OR: [{ validUntil: null }, { validUntil: { gt: at } }],
      limitValue: { not: null },
    },
    orderBy: { limitValue: "desc" },
  });

  const dailyLimit = grant?.limitValue ?? null;
  if (dailyLimit == null || dailyLimit < 1) {
    return { ok: false, skipped: "no_limit" };
  }

  const dayStart = startOfUtcDay(at);
  const used = await prisma.osMonitoringPulse.count({
    where: { organizationId: input.organizationId, generatedAt: { gte: dayStart } },
  });
  if (used >= dailyLimit) {
    return { ok: false, skipped: "quota" };
  }

  const [
    documentsNeedingReview,
    latestReadiness,
    latestDiagnostic,
    openReconciliations,
  ] = await Promise.all([
    prisma.document.count({
      where: { organizationId: input.organizationId, processingStatus: "REVIEW_REQUIRED" },
    }),
    prisma.diagnosticReadinessAssessment.findFirst({
      where: { organizationId: input.organizationId },
      orderBy: { createdAt: "desc" },
      select: { status: true },
    }),
    prisma.diagnosticRun.findFirst({
      where: { organizationId: input.organizationId },
      orderBy: { createdAt: "desc" },
      select: {
        status: true,
        score: { select: { status: true, overallScore: true } },
      },
    }),
    prisma.evidenceReconciliation.count({
      where: { organizationId: input.organizationId, status: "OPEN" },
    }),
  ]);

  const pulse = buildOsMonitoringPulseSnapshot({
    hasActiveOs: true,
    subscriptionStatus: subscription.status,
    planCode: subscription.plan.code,
    documentsNeedingReview,
    readinessStatus: latestReadiness?.status ?? null,
    latestDiagnosticStatus: latestDiagnostic?.status ?? null,
    latestScoreStatus: latestDiagnostic?.score?.status ?? null,
    latestOverallScore: latestDiagnostic?.score?.overallScore ?? null,
    openReconciliations,
    generatedAt: at,
  });

  await prisma.osMonitoringPulse.create({
    data: {
      organizationId: input.organizationId,
      generatedAt: new Date(pulse.generatedAt),
      tone: pulse.tone,
      headline: pulse.headline,
      snapshot: pulse as unknown as Prisma.InputJsonValue,
      requestedByUserId: input.requestedByUserId ?? null,
      reason: input.reason,
    },
  });

  await prisma.auditEvent.create({
    data: {
      action: "os.monitoring_pulse",
      entityType: "organization",
      entityId: input.organizationId,
      organizationId: input.organizationId,
      actorUserId: input.requestedByUserId ?? null,
      metadata: {
        tone: pulse.tone,
        reason: input.reason,
        planCode: pulse.planCode,
        pulsesUsedToday: used + 1,
        dailyLimit,
        source: "worker",
      },
    },
  });

  if (pulse.tone === "attention" || pulse.tone === "critical") {
    const day = at.toISOString().slice(0, 10);
    const kind = `pulse.${pulse.tone}`;
    const dedupeKey = `${kind}:${day}`;
    await prisma.osAlert.upsert({
      where: {
        organizationId_dedupeKey: {
          organizationId: input.organizationId,
          dedupeKey,
        },
      },
      create: {
        organizationId: input.organizationId,
        severity: pulse.tone === "critical" ? "CRITICAL" : "ATTENTION",
        kind,
        title: pulse.headline,
        body: pulse.headline,
        payload: pulse as unknown as Prisma.InputJsonValue,
        dedupeKey,
      },
      update: {
        title: pulse.headline,
        body: pulse.headline,
        payload: pulse as unknown as Prisma.InputJsonValue,
      },
    });
  }

  return { ok: true, pulse };
}

export async function listOrganizationsDueForScheduledPulse(
  prisma: PrismaClient,
  at = new Date(),
): Promise<string[]> {
  const grants = await prisma.entitlementGrant.findMany({
    where: {
      code: "os.monitoring",
      scopeType: "ORGANIZATION",
      revokedAt: null,
      validFrom: { lte: at },
      OR: [{ validUntil: null }, { validUntil: { gt: at } }],
      limitValue: { gt: 0 },
    },
    select: { organizationId: true, limitValue: true },
  });

  const dayStart = startOfUtcDay(at);
  const due: string[] = [];
  for (const grant of grants) {
    const used = await prisma.osMonitoringPulse.count({
      where: { organizationId: grant.organizationId, generatedAt: { gte: dayStart } },
    });
    if (used < (grant.limitValue ?? 0)) {
      due.push(grant.organizationId);
    }
  }
  return [...new Set(due)];
}
