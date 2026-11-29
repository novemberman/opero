import {
  BadRequestException,
  Inject,
  Injectable,
  NotFoundException,
} from "@nestjs/common";
import type { PrismaClient } from "@opero/database";
import { AuditService } from "../audit/audit.service";
import { PRISMA_CLIENT } from "../database/database.constants";
import type { AuthenticatedUser } from "../types/express";

@Injectable()
export class OsApprovalsService {
  constructor(
    @Inject(PRISMA_CLIENT) private readonly prisma: PrismaClient,
    private readonly audit: AuditService,
  ) {}

  async listPending(organizationId: string) {
    const [reports, aiVersions] = await Promise.all([
      this.prisma.xRayReport.findMany({
        where: {
          organizationId,
          status: { in: ["REVIEW_REQUIRED", "APPROVED"] },
        },
        orderBy: { updatedAt: "desc" },
        take: 50,
        select: {
          id: true,
          title: true,
          status: true,
          updatedAt: true,
          currentVersionId: true,
        },
      }),
      this.prisma.aIInterpretationVersion.findMany({
        where: {
          organizationId,
          reviewStatus: "PENDING_REVIEW",
          interpretationRun: { status: "SUCCEEDED" },
        },
        orderBy: { createdAt: "desc" },
        take: 50,
        select: {
          id: true,
          versionNumber: true,
          reviewStatus: true,
          createdAt: true,
          unsupportedClaims: true,
          aiInterpretationRunId: true,
          interpretationRun: {
            select: {
              id: true,
              diagnosticRunId: true,
              status: true,
            },
          },
        },
      }),
    ]);

    const aiItems = aiVersions.map((v) => {
      const unsupported = Array.isArray(v.unsupportedClaims)
        ? v.unsupportedClaims.length
        : 0;
      return {
        type: "ai_interpretation" as const,
        id: v.id,
        runId: v.aiInterpretationRunId,
        diagnosticRunId: v.interpretationRun.diagnosticRunId,
        versionNumber: v.versionNumber,
        reviewStatus: v.reviewStatus,
        unsupportedClaimCount: unsupported,
        createdAt: v.createdAt,
        href: `/organizations/${organizationId}/ai/${v.aiInterpretationRunId}`,
      };
    });

    const reportItems = reports.map((r) => ({
      type: "report" as const,
      id: r.id,
      title: r.title,
      status: r.status,
      updatedAt: r.updatedAt,
      href: `/organizations/${organizationId}/reports/${r.id}`,
    }));

    return {
      pendingCount: aiItems.length + reportItems.length,
      reports: reportItems,
      aiInterpretations: aiItems,
    };
  }

  async reviewAiInterpretation(input: {
    organizationId: string;
    versionId: string;
    decision: "ACCEPTED" | "REJECTED";
    note?: string;
    actor: AuthenticatedUser;
    requestId?: string;
  }) {
    const version = await this.prisma.aIInterpretationVersion.findFirst({
      where: { id: input.versionId, organizationId: input.organizationId },
    });
    if (!version) throw new NotFoundException("AI interpretation version not found");
    if (version.reviewStatus !== "PENDING_REVIEW") {
      throw new BadRequestException(
        `AI interpretation already ${version.reviewStatus.toLowerCase()}`,
      );
    }

    const updated = await this.prisma.aIInterpretationVersion.update({
      where: { id: version.id },
      data: {
        reviewStatus: input.decision,
        reviewedAt: new Date(),
        reviewedByUserId: input.actor.id,
        reviewNote: input.note?.trim() || null,
      },
    });

    await this.audit.record({
      action:
        input.decision === "ACCEPTED"
          ? "os.ai_interpretation.accepted"
          : "os.ai_interpretation.rejected",
      entityType: "ai_interpretation_version",
      entityId: version.id,
      organizationId: input.organizationId,
      actorUserId: input.actor.id,
      requestId: input.requestId,
      metadata: { note: input.note ?? null },
    });

    return updated;
  }
}
