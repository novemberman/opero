import { mkdir, writeFile } from "node:fs/promises";
import path from "node:path";
import { BullModule } from "@nestjs/bullmq";
import { Module } from "@nestjs/common";
import { ConfigService } from "@nestjs/config";
import {
  EMAIL_QUEUE_NAME,
  ResendEmailProvider,
  ResendReceivingClient,
  type InboundAttachmentSource,
} from "@opero/email";
import {
  ClamAvScanner,
  FilesystemObjectStorage,
  MemoryObjectStorage,
  MockMalwareScanner,
  ObjectStoragePort,
  S3ObjectStorage,
  resolveStorageRoot,
  type MalwareScannerPort,
} from "@opero/object-storage";
import type { WorkerEnv } from "../config/env";
import { loadDatabaseModule } from "../database/load-database";
import {
  EMAIL_ATTACHMENT_SOURCE,
  EMAIL_MALWARE_SCANNER,
  EMAIL_OBJECT_STORAGE,
  EMAIL_PORT,
  PRISMA_CLIENT,
} from "./email.constants";
import { EmailInboundHydrateProcessor } from "./email-inbound-hydrate.processor";
import { EmailPurgeProcessor } from "./email-purge.processor";
import { EmailPurgeScheduler } from "./email-purge.scheduler";
import { EmailQueueProcessor } from "./email-queue.processor";
import { EmailSendProcessor } from "./email-send.processor";

/** Local filesystem sink for MAIL_DRIVER=dev (worker parity with API DevEmailService). */
class WorkerDevEmailPort {
  constructor(private readonly mailDir: string) {}

  async send(message: {
    to: string;
    subject: string;
    text: string;
    html?: string;
    idempotencyKey?: string;
  }): Promise<void> {
    await mkdir(this.mailDir, { recursive: true });
    const stamp = new Date().toISOString().replaceAll(":", "-");
    const file = path.join(this.mailDir, `${stamp}-${message.idempotencyKey ?? "mail"}.txt`);
    await writeFile(
      file,
      [`To: ${message.to}`, `Subject: ${message.subject}`, "", message.text].join("\n"),
      "utf8",
    );
  }
}

/** Dev/mock attachment source — no provider network calls. */
class DisabledInboundAttachmentSource implements InboundAttachmentSource {
  async listAttachments(): Promise<[]> {
    return [];
  }

  async downloadAttachment(): Promise<Buffer> {
    throw new Error("Inbound attachment hydration requires MAIL_DRIVER=resend");
  }
}

@Module({
  imports: [BullModule.registerQueue({ name: EMAIL_QUEUE_NAME })],
  providers: [
    {
      provide: PRISMA_CLIENT,
      inject: [ConfigService],
      useFactory: async (config: ConfigService<WorkerEnv, true>) => {
        const { createPrismaClient } = await loadDatabaseModule();
        return createPrismaClient(config.get("DATABASE_URL", { infer: true }));
      },
    },
    {
      provide: EMAIL_PORT,
      inject: [ConfigService],
      useFactory: (config: ConfigService<WorkerEnv, true>) => {
        const driver = config.get("MAIL_DRIVER", { infer: true });
        if (driver === "dev" || driver === "mock") {
          // mock never constructs ResendEmailProvider — filesystem sink only.
          return new WorkerDevEmailPort(config.get("MAIL_DIR", { infer: true }));
        }
        if (driver === "resend") {
          return new ResendEmailProvider({
            apiKey: config.get("RESEND_API_KEY", { infer: true }) ?? "",
            fromAddress: config.get("MAIL_FROM_ADDRESS", { infer: true }) ?? "",
            timeoutMs: config.get("MAIL_TIMEOUT_MS", { infer: true }),
          });
        }
        throw new Error(`Unsupported MAIL_DRIVER=${String(driver)} in worker`);
      },
    },
    {
      provide: EMAIL_OBJECT_STORAGE,
      inject: [ConfigService],
      useFactory: (config: ConfigService<WorkerEnv, true>): ObjectStoragePort => {
        const driver = config.get("DOCUMENT_STORAGE_DRIVER", { infer: true });
        if (driver === "memory") {
          return new MemoryObjectStorage();
        }
        if (driver === "s3") {
          const sse = config.get("S3_SSE", { infer: true });
          return new S3ObjectStorage({
            endpoint: config.get("S3_ENDPOINT", { infer: true })!,
            region: config.get("S3_REGION", { infer: true }),
            accessKeyId: config.get("S3_ACCESS_KEY_ID", { infer: true })!,
            secretAccessKey: config.get("S3_SECRET_ACCESS_KEY", { infer: true })!,
            forcePathStyle: config.get("S3_FORCE_PATH_STYLE", { infer: true }),
            serverSideEncryption: sse === "AES256" ? "AES256" : "none",
          });
        }
        return new FilesystemObjectStorage(
          resolveStorageRoot(config.get("DOCUMENT_STORAGE_ROOT", { infer: true })),
        );
      },
    },
    {
      provide: EMAIL_MALWARE_SCANNER,
      inject: [ConfigService],
      useFactory: (config: ConfigService<WorkerEnv, true>): MalwareScannerPort => {
        if (config.get("DOCUMENT_SCANNER_DRIVER", { infer: true }) === "mock") {
          return new MockMalwareScanner("CLEAN");
        }
        return new ClamAvScanner(
          config.get("CLAMAV_HOST", { infer: true }),
          config.get("CLAMAV_PORT", { infer: true }),
        );
      },
    },
    {
      provide: EMAIL_ATTACHMENT_SOURCE,
      inject: [ConfigService],
      useFactory: (config: ConfigService<WorkerEnv, true>): InboundAttachmentSource => {
        if (config.get("MAIL_DRIVER", { infer: true }) !== "resend") {
          return new DisabledInboundAttachmentSource();
        }
        return new ResendReceivingClient({
          apiKey: config.get("RESEND_API_KEY", { infer: true }) ?? "",
          timeoutMs: config.get("MAIL_TIMEOUT_MS", { infer: true }),
        });
      },
    },
    EmailSendProcessor,
    EmailInboundHydrateProcessor,
    EmailPurgeProcessor,
    EmailQueueProcessor,
    EmailPurgeScheduler,
  ],
})
export class EmailWorkerModule {}
