import {
  ForbiddenException,
  HttpException,
  HttpStatus,
  Inject,
  Injectable,
} from "@nestjs/common";
import type { Prisma, PrismaClient } from "@opero/database";
import {
  buildOsMonitoringPulseSnapshot,
  type OsMonitoringPulseSnapshot,
  type OsStatusResponse,
} from "@opero/shared";
import { AuditService } from "../audit/audit.service";
import { EntitlementsService } from "../billing/entitlements.service";
import { PRISMA_CLIENT } from "../database/database.constants";

function startOfUtcDay(at: Date): Date {
  return new Date(Date.UTC(at.getUTCFullYear(), at.getUTCMonth(), at.getUTCDate()));
}

function toIso(value: Date | null | undefined): string | null {
  return value ? value.toISOString() : null;
}

@Injectable()
export class OsService {
  constructor(
    @Inject(PRISMA_CLIENT) private readonly prisma: PrismaClient,
    private readonly entitlements: EntitlementsService,
    private readonly audit: AuditService,
  ) {}

  async countSeatOccupancy(organizationId: string): Promise<{
    members: number;
    pendingInvites: number;
    used: number;
  }> {
    const now = new Date();
    const [members, pendingInvites] = await Promise.all([
      this.prisma.membership.count({ where: { organizationId } }),
      this.prisma.organizationInvitation.count({
        where: {
          organizationId,
          revokedAt: null,
          consumedAt: null,
          expiresAt: { gt: now },
        },
      }),
    ]);
    return { members, pendingInvites, used: members + pendingInvites };
  }

  /**
   * Enforces active OS + seat capacity before creating a pending invite.
   */
  async assertCanInvite(organizationId: string): Promise<{ seatLimit: number }> {
    const subscription = await this.entitlements.getActiveOsSubscription(organizationId);
    if (!subscription) {
      throw new ForbiddenException({
        message: "An active Opero OS subscription is required to invite teammates.",
        code: "OS_SUBSCRIPTION_REQUIRED",
      });
    }

    const seatLimit = await this.entitlements.getEntitlementLimit({
      organizationId,
      code: "os.seats",
    });
    if (seatLimit == null || seatLimit < 1) {
      throw new ForbiddenException({
        message: "Opero OS seat entitlement is missing for this subscription.",
        code: "OS_SEAT_LIMIT",
      });
    }

    const occupancy = await this.countSeatOccupancy(organizationId);
    if (occupancy.used + 1 > seatLimit) {
      throw new ForbiddenException({
        message: `Opero OS seat limit reached (${occupancy.used}/${seatLimit}). Upgrade or revoke a pending invite.`,
        code: "OS_SEAT_LIMIT",
      });
    }

    return { seatLimit };
  }

  /**
   * Re-check seat capacity when consuming an invite (new membership).
   */
  async assertCanAcceptInvite(organizationId: string): Promise<void> {
    const subscription = await this.entitlements.getActiveOsSubscription(organizationId);
    if (!subscription) {
      throw new ForbiddenException({
        message: "An active Opero OS subscription is required to join this organization.",
        code: "OS_SUBSCRIPTION_REQUIRED",
      });
    }

    const seatLimit = await this.entitlements.getEntitlementLimit({
      organizationId,
      code: "os.seats",
    });
    if (seatLimit == null || seatLimit < 1) {
      throw new ForbiddenException({
        message: "Opero OS seat entitlement is missing for this subscription.",
        code: "OS_SEAT_LIMIT",
      });
    }

    const members = await this.prisma.membership.count({ where: { organizationId } });
    if (members + 1 > seatLimit) {
      throw new ForbiddenException({
        message: `Opero OS seat limit reached (${members}/${seatLimit}).`,
        code: "OS_SEAT_LIMIT",
      });
    }
  }

  async getStatus(organizationId: string): Promise<OsStatusResponse> {
    const at = new Date();
    const subscription = await this.entitlements.getActiveOsSubscription(organizationId, at);
    const occupancy = await this.countSeatOccupancy(organizationId);
    const seatLimit = await this.entitlements.getEntitlementLimit({
      organizationId,
      code: "os.seats",
      at,
    });
    const monitoringLimit = await this.entitlements.getEntitlementLimit({
      organizationId,
      code: "os.monitoring",
      at,
    });

    const dayStart = startOfUtcDay(at);
    const pulsesUsedToday = await this.prisma.osMonitoringPulse.count({
      where: { organizationId, generatedAt: { gte: dayStart } },
    });

    const latestRow = await this.prisma.osMonitoringPulse.findFirst({
      where: { organizationId },
      orderBy: { generatedAt: "desc" },
    });

    const latest = latestRow
      ? (latestRow.snapshot as unknown as OsMonitoringPulseSnapshot)
      : null;

    const [canGenerateReport, canAccessFullReport, canDownloadPdf] = await Promise.all([
      this.entitlements.hasEntitlement({ organizationId, code: "xray.report_generate" }),
      this.entitlements.hasEntitlement({ organizationId, code: "xray.full_report" }),
      this.entitlements.hasEntitlement({ organizationId, code: "xray.pdf_download" }),
    ]);

    const remainingSeats =
      seatLimit == null ? null : Math.max(0, seatLimit - occupancy.used);
    const remainingPulses =
      monitoringLimit == null ? null : Math.max(0, monitoringLimit - pulsesUsedToday);

    return {
      hasActiveOs: Boolean(subscription),
      subscription: subscription
        ? {
            id: subscription.id,
            status: subscription.status,
            planCode: subscription.plan.code,
            planName: subscription.plan.name,
            currentPeriodStart: toIso(subscription.currentPeriodStart),
            currentPeriodEnd: toIso(subscription.currentPeriodEnd),
            graceUntil: toIso(subscription.graceUntil),
            cancelAtPeriodEnd: subscription.cancelAtPeriodEnd,
          }
        : null,
      seats: {
        limit: seatLimit,
        used: occupancy.used,
        members: occupancy.members,
        pendingInvites: occupancy.pendingInvites,
        remaining: remainingSeats,
      },
      monitoring: {
        dailyLimit: monitoringLimit,
        pulsesUsedToday,
        remainingToday: remainingPulses,
        latest,
      },
      xray: {
        canGenerateReport,
        canAccessFullReport,
        canDownloadPdf,
      },
    };
  }

  async buildPulseSnapshot(organizationId: string): Promise<OsMonitoringPulseSnapshot> {
    const at = new Date();
    const subscription = await this.entitlements.getActiveOsSubscription(organizationId, at);

    const [
      documentsNeedingReview,
      latestReadiness,
      latestDiagnostic,
      openReconciliations,
    ] = await Promise.all([
      this.prisma.document.count({
        where: { organizationId, processingStatus: "REVIEW_REQUIRED" },
      }),
      this.prisma.diagnosticReadinessAssessment.findFirst({
        where: { organizationId },
        orderBy: { createdAt: "desc" },
        select: { status: true },
      }),
      this.prisma.diagnosticRun.findFirst({
        where: { organizationId },
        orderBy: { createdAt: "desc" },
        select: {
          status: true,
          score: { select: { status: true, overallScore: true } },
        },
      }),
      this.prisma.evidenceReconciliation.count({
        where: {
          organizationId,
          status: "OPEN",
        },
      }),
    ]);

    return buildOsMonitoringPulseSnapshot({
      hasActiveOs: Boolean(subscription),
      subscriptionStatus: subscription?.status ?? null,
      planCode: subscription?.plan.code ?? null,
      documentsNeedingReview,
      readinessStatus: latestReadiness?.status ?? null,
      latestDiagnosticStatus: latestDiagnostic?.status ?? null,
      latestScoreStatus: latestDiagnostic?.score?.status ?? null,
      latestOverallScore: latestDiagnostic?.score?.overallScore ?? null,
      openReconciliations,
      generatedAt: at,
    });
  }

  async runMonitoringPulse(input: {
    organizationId: string;
    requestedByUserId?: string;
    reason: "scheduled" | "manual" | "status_refresh";
    requestId?: string;
  }): Promise<OsMonitoringPulseSnapshot> {
    const at = new Date();
    const subscription = await this.entitlements.getActiveOsSubscription(
      input.organizationId,
      at,
    );
    if (!subscription) {
      throw new ForbiddenException({
        message: "An active Opero OS subscription is required for monitoring pulses.",
        code: "OS_SUBSCRIPTION_REQUIRED",
      });
    }

    const dailyLimit = await this.entitlements.getEntitlementLimit({
      organizationId: input.organizationId,
      code: "os.monitoring",
      at,
    });
    if (dailyLimit == null || dailyLimit < 1) {
      throw new ForbiddenException({
        message: "Opero OS monitoring entitlement is missing for this subscription.",
        code: "OS_MONITORING_LIMIT",
      });
    }

    const dayStart = startOfUtcDay(at);
    const used = await this.prisma.osMonitoringPulse.count({
      where: { organizationId: input.organizationId, generatedAt: { gte: dayStart } },
    });
    if (used >= dailyLimit) {
      throw new HttpException(
        {
          message: `Daily monitoring pulse quota reached (${used}/${dailyLimit}).`,
          code: "OS_MONITORING_QUOTA",
        },
        HttpStatus.TOO_MANY_REQUESTS,
      );
    }

    const snapshot = await this.buildPulseSnapshot(input.organizationId);
    await this.prisma.osMonitoringPulse.create({
      data: {
        organizationId: input.organizationId,
        generatedAt: new Date(snapshot.generatedAt),
        tone: snapshot.tone,
        headline: snapshot.headline,
        snapshot: snapshot as unknown as Prisma.InputJsonValue,
        requestedByUserId: input.requestedByUserId ?? null,
        reason: input.reason,
      },
    });

    await this.audit.record({
      action: "os.monitoring_pulse",
      entityType: "organization",
      entityId: input.organizationId,
      organizationId: input.organizationId,
      actorUserId: input.requestedByUserId,
      requestId: input.requestId,
      metadata: {
        tone: snapshot.tone,
        reason: input.reason,
        planCode: snapshot.planCode,
        pulsesUsedToday: used + 1,
        dailyLimit,
      },
    });

    return snapshot;
  }

  /** Organization ids with active OS monitoring entitlement (for worker scheduler). */
  async listOrganizationsDueForScheduledPulse(at = new Date()): Promise<string[]> {
    const grants = await this.prisma.entitlementGrant.findMany({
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
      const used = await this.prisma.osMonitoringPulse.count({
        where: { organizationId: grant.organizationId, generatedAt: { gte: dayStart } },
      });
      const limit = grant.limitValue ?? 0;
      if (used < limit) {
        due.push(grant.organizationId);
      }
    }
    return [...new Set(due)];
  }
}
