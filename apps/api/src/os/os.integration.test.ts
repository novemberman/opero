/**
 * Opero OS Command Center: status, seat enforcement, monitoring pulse quota.
 */
import type { INestApplication } from "@nestjs/common";
import { randomUUID } from "node:crypto";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { createTestApp } from "../testing/app-factory";
import type { MemoryEmailService } from "../testing/memory-email.service";
import {
  cleanupPhase6,
  createOrganization,
  get,
  post,
  resetDatabase,
  signUp,
  testPrisma,
} from "../testing/phase6-fixtures";
import { PAYMENT_PROVIDER } from "../billing/payment.tokens";
import type { MockKorapayProvider } from "@opero/payments";

describe("Opero OS Command Center", () => {
  let app: INestApplication;
  let mail: MemoryEmailService;
  let payments: MockKorapayProvider;
  const prisma = testPrisma();

  beforeAll(async () => {
    await resetDatabase();
    ({ app, mail } = await createTestApp({
      envOverrides: {
        PAYMENT_PROVIDER: "mock",
        KORAPAY_SECRET_KEY: "test_korapay_secret_key_do_not_use_live",
      },
    }));
    payments = app.get(PAYMENT_PROVIDER) as MockKorapayProvider;
  });

  afterAll(async () => {
    await cleanupPhase6(app);
    await app.close();
    await prisma.$disconnect();
  });

  async function subscribeOs(label: string) {
    const owner = await signUp(app, mail, `${label}-own`);
    const organizationId = await createOrganization(app, owner, label);
    const checkout = await post(
      app,
      owner,
      `/organizations/${organizationId}/billing/checkout/subscription`,
    )
      .send({
        planCode: "OS_STARTER",
        purpose: "SUBSCRIPTION_START",
        idempotencyKey: `os-${randomUUID()}`,
      })
      .expect(201);

    const reference = checkout.body.checkout.reference as string;
    payments.settle(reference, "success");
    await post(app, owner, `/organizations/${organizationId}/billing/payments/verify`)
      .send({ reference })
      .expect(200);

    return { owner, organizationId };
  }

  it("returns OS status without subscription and blocks invites", async () => {
    const owner = await signUp(app, mail, "os-status-free");
    const organizationId = await createOrganization(app, owner, "os-status-free");

    const status = await get(app, owner, `/organizations/${organizationId}/os/status`).expect(200);
    expect(status.body.status.hasActiveOs).toBe(false);
    expect(status.body.status.seats.members).toBe(1);
    expect(status.body.status.seats.limit).toBeNull();

    const invite = await post(app, owner, `/organizations/${organizationId}/invitations`).send({
      email: `teammate-${randomUUID().slice(0, 8)}@example.com`,
      role: "ANALYST",
    });
    expect(invite.status).toBe(403);
    expect(invite.body.code ?? invite.body.message).toBeTruthy();
    const body = invite.body as { code?: string; message?: string };
    expect(body.code === "OS_SUBSCRIPTION_REQUIRED" || /Opero OS/i.test(body.message ?? "")).toBe(
      true,
    );
  });

  it("activates OS status, enforces seats, and respects monitoring quota", async () => {
    const { owner, organizationId } = await subscribeOs("os-active");

    const status = await get(app, owner, `/organizations/${organizationId}/os/status`).expect(200);
    expect(status.body.status.hasActiveOs).toBe(true);
    expect(status.body.status.subscription.planCode).toBe("OS_STARTER");
    expect(status.body.status.seats.limit).toBe(5);
    expect(status.body.status.monitoring.dailyLimit).toBe(1);
    expect(status.body.status.xray.canGenerateReport).toBe(true);

    const pulse1 = await post(
      app,
      owner,
      `/organizations/${organizationId}/os/monitoring/pulse`,
    )
      .send({})
      .expect(200);
    expect(pulse1.body.pulse.tone).toBeTruthy();

    const pulse2 = await post(
      app,
      owner,
      `/organizations/${organizationId}/os/monitoring/pulse`,
    ).send({});
    expect(pulse2.status).toBe(429);

    // Fill remaining seats: Starter limit 5 = 1 owner + 4 invites.
    for (let i = 0; i < 4; i += 1) {
      await post(app, owner, `/organizations/${organizationId}/invitations`)
        .send({
          email: `seat-${i}-${randomUUID().slice(0, 6)}@example.com`,
          role: "ANALYST",
        })
        .expect(201);
    }

    const blocked = await post(app, owner, `/organizations/${organizationId}/invitations`).send({
      email: `over-${randomUUID().slice(0, 6)}@example.com`,
      role: "VIEWER",
    });
    expect(blocked.status).toBe(403);
    expect(
      blocked.body.code === "OS_SEAT_LIMIT" || /seat limit/i.test(String(blocked.body.message)),
    ).toBe(true);

    const after = await get(app, owner, `/organizations/${organizationId}/os/status`).expect(200);
    expect(after.body.status.seats.used).toBe(5);
    expect(after.body.status.seats.remaining).toBe(0);
    expect(after.body.status.monitoring.pulsesUsedToday).toBe(1);
  });
});
