import { describe, expect, it, vi } from "vitest";
import {
  EMAIL_INBOUND_HYDRATE_JOB,
  EMAIL_PURGE_JOB,
  EMAIL_SEND_JOB,
} from "@opero/email";
import { EmailQueueProcessor } from "./email-queue.processor";

describe("EmailQueueProcessor", () => {
  it("routes send / hydrate / purge by job name and ignores unknown", async () => {
    const send = { process: vi.fn().mockResolvedValue(undefined) };
    const hydrate = { process: vi.fn().mockResolvedValue(undefined) };
    const purge = { process: vi.fn().mockResolvedValue({ purgedInbound: 0, purgedOutbound: 0 }) };
    const router = new EmailQueueProcessor(send as never, hydrate as never, purge as never);

    await router.process({ id: "1", name: EMAIL_SEND_JOB, data: {} } as never);
    await router.process({ id: "2", name: EMAIL_INBOUND_HYDRATE_JOB, data: {} } as never);
    await router.process({ id: "3", name: EMAIL_PURGE_JOB, data: {} } as never);
    await router.process({ id: "4", name: "email.unknown", data: {} } as never);

    expect(send.process).toHaveBeenCalledTimes(1);
    expect(hydrate.process).toHaveBeenCalledTimes(1);
    expect(purge.process).toHaveBeenCalledTimes(1);
  });
});
