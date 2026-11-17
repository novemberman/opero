import type {
  AcceptanceBudgetStore,
  AcceptanceReservation,
  AcceptanceReservationRequest,
  AcceptanceSettleInput,
  MicroUsd,
} from "@opero/ai";
import type { PrismaClient } from "@opero/database";
import { randomUUID } from "node:crypto";

const ACTIVE = ["RESERVED", "SETTLED"] as const;

/**
 * Postgres-backed acceptance budget store. Uses a transaction-scoped advisory
 * lock so concurrent workers cannot oversubscribe request or spend caps.
 */
export class PrismaAcceptanceBudgetStore implements AcceptanceBudgetStore {
  constructor(
    private readonly prisma: PrismaClient,
    private readonly limits: { maxProviderRequests: number; maxSpendMicroUsd: MicroUsd },
  ) {}

  async reserve(
    input: AcceptanceReservationRequest & { estimatedCostMicroUsd: MicroUsd },
  ): Promise<AcceptanceReservation> {
    return this.prisma.$transaction(async (tx) => {
      await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtext('ai-acceptance-budget'))`;

      const active = await tx.aiAcceptanceProviderCall.findMany({
        where: { status: { in: [...ACTIVE] } },
        select: {
          status: true,
          estimatedCostMicroUsd: true,
          actualCostMicroUsd: true,
        },
      });
      if (active.length >= this.limits.maxProviderRequests) {
        return {
          ok: false as const,
          code: "AI_ACCEPTANCE_REQUEST_CAP",
          message: `AI acceptance provider request cap (${this.limits.maxProviderRequests}) would be exceeded`,
        };
      }
      const outstandingSpend = active.reduce((sum, row) => {
        if (row.status === "RESERVED") return sum + row.estimatedCostMicroUsd;
        return sum + (row.actualCostMicroUsd ?? row.estimatedCostMicroUsd);
      }, 0);
      if (outstandingSpend + input.estimatedCostMicroUsd > this.limits.maxSpendMicroUsd) {
        return {
          ok: false as const,
          code: "AI_ACCEPTANCE_SPEND_CAP",
          message: "AI acceptance spend cap would be exceeded",
        };
      }

      const id = randomUUID();
      await tx.aiAcceptanceProviderCall.create({
        data: {
          id,
          organizationId: input.organizationId,
          diagnosticRunId: input.diagnosticRunId,
          aiInterpretationRunId: input.aiInterpretationRunId,
          status: "RESERVED",
          model: input.model,
          estimatedInputTokens: input.estimatedInputTokens,
          estimatedOutputTokens: input.estimatedOutputTokens,
          estimatedCostMicroUsd: input.estimatedCostMicroUsd,
        },
      });
      return {
        ok: true as const,
        callId: id,
        estimatedCostMicroUsd: input.estimatedCostMicroUsd,
        estimatedInputTokens: input.estimatedInputTokens,
        estimatedOutputTokens: input.estimatedOutputTokens,
      };
    });
  }

  async settle(
    input: AcceptanceSettleInput & { actualCostMicroUsd: MicroUsd | null },
  ): Promise<void> {
    const row = await this.prisma.aiAcceptanceProviderCall.findUnique({
      where: { id: input.callId },
    });
    if (!row || row.status !== "RESERVED") return;

    if (input.usage && input.actualCostMicroUsd != null) {
      await this.prisma.aiAcceptanceProviderCall.update({
        where: { id: input.callId },
        data: {
          status: "SETTLED",
          actualInputTokens: input.usage.inputTokens,
          actualOutputTokens: input.usage.outputTokens,
          actualCostMicroUsd: input.actualCostMicroUsd,
          errorCode: input.errorCode ?? null,
        },
      });
      return;
    }

    // Fail-closed / error path: consume the reserved estimate so the attempt counts.
    await this.prisma.aiAcceptanceProviderCall.update({
      where: { id: input.callId },
      data: {
        status: "SETTLED",
        actualInputTokens: row.estimatedInputTokens,
        actualOutputTokens: input.usage?.outputTokens ?? 0,
        actualCostMicroUsd: row.estimatedCostMicroUsd,
        errorCode: input.errorCode ?? "AI_ACCEPTANCE_USAGE_UNKNOWN",
      },
    });
  }

  async countConsumedRequests(): Promise<number> {
    return this.prisma.aiAcceptanceProviderCall.count({
      where: { status: { in: [...ACTIVE] } },
    });
  }

  async sumOutstandingMicroUsd(): Promise<MicroUsd> {
    const active = await this.prisma.aiAcceptanceProviderCall.findMany({
      where: { status: { in: [...ACTIVE] } },
      select: { status: true, estimatedCostMicroUsd: true, actualCostMicroUsd: true },
    });
    return active.reduce((sum, row) => {
      if (row.status === "RESERVED") return sum + row.estimatedCostMicroUsd;
      return sum + (row.actualCostMicroUsd ?? row.estimatedCostMicroUsd);
    }, 0);
  }
}
