import {
  BadRequestException,
  Inject,
  Injectable,
  NotFoundException,
} from "@nestjs/common";
import type { PrismaClient } from "@opero/database";
import { PRISMA_CLIENT } from "../database/database.constants";
import type { AuthenticatedUser } from "../types/express";

@Injectable()
export class OsInboxService {
  constructor(@Inject(PRISMA_CLIENT) private readonly prisma: PrismaClient) {}

  list(organizationId: string) {
    return this.prisma.osInboxItem.findMany({
      where: {
        organizationId,
        status: { in: ["OPEN", "IN_PROGRESS"] },
      },
      orderBy: { createdAt: "desc" },
      take: 100,
      include: {
        assignee: { select: { id: true, email: true, name: true } },
      },
    });
  }

  async syncFromWorkspace(organizationId: string) {
    const [docs, reports, aiPending] = await Promise.all([
      this.prisma.document.count({
        where: { organizationId, processingStatus: "REVIEW_REQUIRED" },
      }),
      this.prisma.xRayReport.findMany({
        where: { organizationId, status: "REVIEW_REQUIRED" },
        select: { id: true, title: true },
        take: 20,
      }),
      this.prisma.aIInterpretationVersion.findMany({
        where: {
          organizationId,
          reviewStatus: "PENDING_REVIEW",
          interpretationRun: { status: "SUCCEEDED" },
        },
        select: { id: true, aiInterpretationRunId: true, versionNumber: true },
        take: 20,
      }),
    ]);

    const created: string[] = [];
    for (const report of reports) {
      const existing = await this.prisma.osInboxItem.findFirst({
        where: {
          organizationId,
          sourceType: "xray_report",
          sourceId: report.id,
          status: { in: ["OPEN", "IN_PROGRESS"] },
        },
      });
      if (existing) continue;
      const row = await this.prisma.osInboxItem.create({
        data: {
          organizationId,
          kind: "REPORT_APPROVAL",
          title: `Approve report: ${report.title}`,
          href: `/organizations/${organizationId}/reports/${report.id}`,
          sourceType: "xray_report",
          sourceId: report.id,
        },
      });
      created.push(row.id);
    }

    for (const ai of aiPending) {
      const existing = await this.prisma.osInboxItem.findFirst({
        where: {
          organizationId,
          sourceType: "ai_interpretation_version",
          sourceId: ai.id,
          status: { in: ["OPEN", "IN_PROGRESS"] },
        },
      });
      if (existing) continue;
      const row = await this.prisma.osInboxItem.create({
        data: {
          organizationId,
          kind: "AI_REVIEW",
          title: `Review AI interpretation v${ai.versionNumber}`,
          href: `/organizations/${organizationId}/ai/${ai.aiInterpretationRunId}`,
          sourceType: "ai_interpretation_version",
          sourceId: ai.id,
        },
      });
      created.push(row.id);
    }

    return { documentsNeedingReview: docs, created: created.length };
  }

  async assign(input: {
    organizationId: string;
    itemId: string;
    assigneeUserId: string | null;
    actor: AuthenticatedUser;
  }) {
    const item = await this.prisma.osInboxItem.findFirst({
      where: { id: input.itemId, organizationId: input.organizationId },
    });
    if (!item) throw new NotFoundException("Inbox item not found");
    if (input.assigneeUserId) {
      const member = await this.prisma.membership.findFirst({
        where: { organizationId: input.organizationId, userId: input.assigneeUserId },
      });
      if (!member) throw new BadRequestException("Assignee must be an org member");
    }
    return this.prisma.osInboxItem.update({
      where: { id: item.id },
      data: {
        assigneeUserId: input.assigneeUserId,
        status: input.assigneeUserId ? "IN_PROGRESS" : item.status,
      },
    });
  }

  async complete(input: { organizationId: string; itemId: string }) {
    const item = await this.prisma.osInboxItem.findFirst({
      where: { id: input.itemId, organizationId: input.organizationId },
    });
    if (!item) throw new NotFoundException("Inbox item not found");
    return this.prisma.osInboxItem.update({
      where: { id: item.id },
      data: { status: "DONE", completedAt: new Date() },
    });
  }
}
