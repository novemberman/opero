import { describe, expect, it, vi } from "vitest";
import { refreshSubscriptionLifecycle } from "./run-subscription-lifecycle";

function makePrisma(sub: Record<string, unknown>) {
  const update = vi.fn().mockResolvedValue({ ...sub, status: "EXPIRED" });
  const subscriptionEventCreate = vi.fn();
  const entitlementUpdateMany = vi.fn();
  const auditCreate = vi.fn();
  return {
    subscription: {
      findFirst: vi.fn().mockResolvedValue(sub),
      update,
    },
    $transaction: vi.fn(async (fn: (tx: unknown) => Promise<unknown>) =>
      fn({
        subscription: { update },
        subscriptionEvent: { create: subscriptionEventCreate },
        entitlementGrant: { updateMany: entitlementUpdateMany },
        auditEvent: { create: auditCreate },
      }),
    ),
    _spies: { update, subscriptionEventCreate, entitlementUpdateMany, auditCreate },
  };
}

describe("refreshSubscriptionLifecycle", () => {
  const base = {
    id: "sub-1",
    organizationId: "org-1",
    status: "ACTIVE",
    cancelAtPeriodEnd: false,
    currentPeriodEnd: new Date("2026-01-01T00:00:00.000Z"),
    graceUntil: new Date("2026-01-04T00:00:00.000Z"),
  };

  it("moves ACTIVE past period end into GRACE when still inside graceUntil", async () => {
    const prisma = makePrisma(base);
    const result = await refreshSubscriptionLifecycle(prisma as never, {
      organizationId: "org-1",
      subscriptionId: "sub-1",
      at: new Date("2026-01-02T00:00:00.000Z"),
    });
    expect(result).toEqual({ id: "sub-1", from: "ACTIVE", to: "GRACE" });
    expect(prisma._spies.update).toHaveBeenCalledWith(
      expect.objectContaining({ data: { status: "GRACE" } }),
    );
  });

  it("cancels at period end when cancelAtPeriodEnd is set", async () => {
    const prisma = makePrisma({ ...base, cancelAtPeriodEnd: true });
    const result = await refreshSubscriptionLifecycle(prisma as never, {
      organizationId: "org-1",
      subscriptionId: "sub-1",
      at: new Date("2026-01-02T00:00:00.000Z"),
    });
    expect(result).toEqual({ id: "sub-1", from: "ACTIVE", to: "CANCELED" });
    expect(prisma._spies.entitlementUpdateMany).toHaveBeenCalled();
  });

  it("expires ACTIVE when grace window has elapsed", async () => {
    const prisma = makePrisma(base);
    const result = await refreshSubscriptionLifecycle(prisma as never, {
      organizationId: "org-1",
      subscriptionId: "sub-1",
      at: new Date("2026-01-05T00:00:00.000Z"),
    });
    expect(result).toEqual({ id: "sub-1", from: "ACTIVE", to: "EXPIRED" });
  });

  it("no-ops when still inside the paid period", async () => {
    const prisma = makePrisma(base);
    const result = await refreshSubscriptionLifecycle(prisma as never, {
      organizationId: "org-1",
      subscriptionId: "sub-1",
      at: new Date("2025-12-15T00:00:00.000Z"),
    });
    expect(result).toBeNull();
    expect(prisma.$transaction).not.toHaveBeenCalled();
  });
});
