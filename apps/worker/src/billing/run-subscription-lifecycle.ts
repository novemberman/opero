import type { PrismaClient, SubscriptionStatus } from "@opero/database";

/**
 * Applies period expiry / grace / cancel-at-period-end transitions.
 * Does not charge the customer. Safe for scheduled sweeps.
 */
export async function refreshSubscriptionLifecycle(
  prisma: PrismaClient,
  input: { organizationId: string; subscriptionId: string; at?: Date },
): Promise<{ id: string; from: SubscriptionStatus; to: SubscriptionStatus } | null> {
  const at = input.at ?? new Date();
  const sub = await prisma.subscription.findFirst({
    where: { id: input.subscriptionId, organizationId: input.organizationId },
  });
  if (!sub) return null;

  let next: SubscriptionStatus = sub.status;
  const pastPeriodEnd =
    Boolean(sub.currentPeriodEnd) && at > (sub.currentPeriodEnd as Date);

  if (pastPeriodEnd && (sub.status === "ACTIVE" || sub.status === "GRACE" || sub.status === "PAST_DUE")) {
    if (sub.cancelAtPeriodEnd) {
      next = "CANCELED";
    } else if (sub.status === "ACTIVE" && sub.graceUntil && at <= sub.graceUntil) {
      next = "GRACE";
    } else if (sub.status === "GRACE" && sub.graceUntil && at > sub.graceUntil) {
      next = "EXPIRED";
    } else if (sub.status === "ACTIVE" && (!sub.graceUntil || at > sub.graceUntil)) {
      next = "EXPIRED";
    } else if (sub.status === "PAST_DUE") {
      next = "EXPIRED";
    }
  } else if (sub.status === "GRACE" && sub.graceUntil && at > sub.graceUntil) {
    next = "EXPIRED";
  }

  if (next === sub.status) return null;

  await prisma.$transaction(async (tx) => {
    await tx.subscription.update({
      where: { id: sub.id },
      data: { status: next },
    });
    await tx.subscriptionEvent.create({
      data: {
        subscriptionId: sub.id,
        organizationId: input.organizationId,
        fromStatus: sub.status,
        toStatus: next,
        reason: "lifecycle_refresh",
      },
    });
    if (next === "EXPIRED" || next === "CANCELED") {
      await tx.entitlementGrant.updateMany({
        where: {
          organizationId: input.organizationId,
          sourceType: "SUBSCRIPTION",
          sourceId: sub.id,
          revokedAt: null,
        },
        data: {
          revokedAt: at,
          revokeReason: next === "CANCELED" ? "subscription_canceled" : "subscription_expired",
          validUntil: at,
        },
      });
    }
    await tx.auditEvent.create({
      data: {
        organizationId: input.organizationId,
        action: "billing.subscription_status_changed",
        entityType: "subscription",
        entityId: sub.id,
        metadata: { from: sub.status, to: next, source: "worker_lifecycle_sweep" },
      },
    });
  });

  return { id: sub.id, from: sub.status, to: next };
}

export async function listSubscriptionsNeedingLifecycleRefresh(
  prisma: PrismaClient,
  at = new Date(),
): Promise<Array<{ id: string; organizationId: string }>> {
  return prisma.subscription.findMany({
    where: {
      OR: [
        {
          status: { in: ["ACTIVE", "GRACE", "PAST_DUE"] },
          currentPeriodEnd: { lt: at },
        },
        {
          status: "GRACE",
          graceUntil: { lt: at },
        },
      ],
    },
    select: { id: true, organizationId: true },
    take: 500,
  });
}

export async function listSubscriptionsDueForRenewalReminder(
  prisma: PrismaClient,
  withinDays = 7,
  at = new Date(),
): Promise<
  Array<{
    id: string;
    organizationId: string;
    currentPeriodEnd: Date | null;
    plan: { code: string; name: string };
  }>
> {
  const horizon = new Date(at.getTime() + withinDays * 24 * 60 * 60 * 1000);
  return prisma.subscription.findMany({
    where: {
      status: { in: ["ACTIVE", "GRACE", "PAST_DUE"] },
      cancelAtPeriodEnd: false,
      currentPeriodEnd: { lte: horizon, gte: at },
    },
    select: {
      id: true,
      organizationId: true,
      currentPeriodEnd: true,
      plan: { select: { code: true, name: true } },
    },
    orderBy: { currentPeriodEnd: "asc" },
    take: 500,
  });
}
