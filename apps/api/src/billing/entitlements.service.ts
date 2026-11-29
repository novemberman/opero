import { Inject, Injectable } from "@nestjs/common";
import type { PrismaClient } from "@opero/database";
import type { EntitlementCode } from "@opero/shared";
import {
  FREE_TIER_ENTITLEMENTS,
  isOsActiveSubscriptionStatus,
  isOsProductCode,
} from "@opero/shared";
import { PRISMA_CLIENT } from "../database/database.constants";

@Injectable()
export class EntitlementsService {
  constructor(@Inject(PRISMA_CLIENT) private readonly prisma: PrismaClient) {}

  /**
   * True when the organization holds an active grant for `code`.
   * Report-scoped codes also accept an org-wide grant (e.g. OS subscription).
   */
  async hasEntitlement(input: {
    organizationId: string;
    code: EntitlementCode;
    reportId?: string | null;
    at?: Date;
  }): Promise<boolean> {
    const at = input.at ?? new Date();
    if ((FREE_TIER_ENTITLEMENTS as readonly string[]).includes(input.code)) {
      return true;
    }

    const grants = await this.prisma.entitlementGrant.findMany({
      where: {
        organizationId: input.organizationId,
        code: input.code,
        revokedAt: null,
        validFrom: { lte: at },
        OR: [{ validUntil: null }, { validUntil: { gt: at } }],
      },
      select: { scopeType: true, scopeId: true },
    });

    return grants.some((grant) => {
      if (grant.scopeType === "ORGANIZATION") return true;
      if (grant.scopeType === "REPORT" && input.reportId && grant.scopeId === input.reportId) {
        return true;
      }
      return false;
    });
  }

  /**
   * Highest active ORGANIZATION-scoped limit for an entitlement code (e.g. os.seats).
   * Returns null when no active grant exists.
   */
  async getEntitlementLimit(input: {
    organizationId: string;
    code: EntitlementCode;
    at?: Date;
  }): Promise<number | null> {
    const at = input.at ?? new Date();
    const grants = await this.prisma.entitlementGrant.findMany({
      where: {
        organizationId: input.organizationId,
        code: input.code,
        scopeType: "ORGANIZATION",
        revokedAt: null,
        validFrom: { lte: at },
        OR: [{ validUntil: null }, { validUntil: { gt: at } }],
        limitValue: { not: null },
      },
      select: { limitValue: true },
      orderBy: { limitValue: "desc" },
      take: 1,
    });
    return grants[0]?.limitValue ?? null;
  }

  /**
   * Active Opero OS subscription for the org (ACTIVE / GRACE / PAST_DUE), if any.
   */
  async getActiveOsSubscription(organizationId: string, at = new Date()) {
    const subscriptions = await this.prisma.subscription.findMany({
      where: {
        organizationId,
        status: { in: ["ACTIVE", "GRACE", "PAST_DUE"] },
      },
      include: { plan: { select: { code: true, name: true } } },
      orderBy: { updatedAt: "desc" },
    });

    return (
      subscriptions.find((row) => {
        if (!isOsProductCode(row.plan.code)) return false;
        if (!isOsActiveSubscriptionStatus(row.status)) return false;
        if (row.status === "GRACE" && row.graceUntil && row.graceUntil.getTime() <= at.getTime()) {
          return false;
        }
        return true;
      }) ?? null
    );
  }

  async listActive(organizationId: string, at = new Date()) {
    return this.prisma.entitlementGrant.findMany({
      where: {
        organizationId,
        revokedAt: null,
        validFrom: { lte: at },
        OR: [{ validUntil: null }, { validUntil: { gt: at } }],
      },
      orderBy: { createdAt: "desc" },
    });
  }

  async canAccessFullReport(organizationId: string, reportId: string): Promise<boolean> {
    return this.hasEntitlement({
      organizationId,
      code: "xray.full_report",
      reportId,
    });
  }

  async canDownloadPdf(organizationId: string, reportId: string): Promise<boolean> {
    return this.hasEntitlement({
      organizationId,
      code: "xray.pdf_download",
      reportId,
    });
  }

  /** Required to publish / generate a PDF for a report (D-P0-005). */
  async canGenerateReport(organizationId: string, reportId: string): Promise<boolean> {
    return this.hasEntitlement({
      organizationId,
      code: "xray.report_generate",
      reportId,
    });
  }
}
