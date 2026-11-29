import { Inject, Injectable, NotFoundException } from "@nestjs/common";
import type { PrismaClient } from "@opero/database";
import { PRISMA_CLIENT } from "../database/database.constants";
import type { AuthenticatedUser } from "../types/express";

@Injectable()
export class OsAlertsService {
  constructor(@Inject(PRISMA_CLIENT) private readonly prisma: PrismaClient) {}

  list(organizationId: string, opts?: { unreadOnly?: boolean }) {
    return this.prisma.osAlert.findMany({
      where: {
        organizationId,
        ...(opts?.unreadOnly ? { readAt: null } : {}),
      },
      orderBy: { createdAt: "desc" },
      take: 50,
    });
  }

  async markRead(input: {
    organizationId: string;
    alertId: string;
    actor: AuthenticatedUser;
  }) {
    const row = await this.prisma.osAlert.findFirst({
      where: { id: input.alertId, organizationId: input.organizationId },
    });
    if (!row) throw new NotFoundException("Alert not found");
    if (row.readAt) return row;
    return this.prisma.osAlert.update({
      where: { id: row.id },
      data: { readAt: new Date(), readByUserId: input.actor.id },
    });
  }

  /**
   * Upsert a debounced alert from monitoring pulse tone.
   * dedupeKey = kind + UTC day so critical/attention fire at most once/day/kind.
   */
  async upsertFromPulse(input: {
    organizationId: string;
    tone: string;
    headline: string;
    snapshot: unknown;
  }) {
    if (input.tone !== "attention" && input.tone !== "critical") return null;
    const severity = input.tone === "critical" ? "CRITICAL" : "ATTENTION";
    const day = new Date().toISOString().slice(0, 10);
    const kind = `pulse.${input.tone}`;
    const dedupeKey = `${kind}:${day}`;
    return this.prisma.osAlert.upsert({
      where: {
        organizationId_dedupeKey: {
          organizationId: input.organizationId,
          dedupeKey,
        },
      },
      create: {
        organizationId: input.organizationId,
        severity,
        kind,
        title: input.headline,
        body: input.headline,
        payload: input.snapshot as object,
        dedupeKey,
      },
      update: {
        title: input.headline,
        body: input.headline,
        payload: input.snapshot as object,
      },
    });
  }
}
