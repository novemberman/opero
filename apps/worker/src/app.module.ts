import { BullModule } from "@nestjs/bullmq";
import { Module } from "@nestjs/common";
import { ConfigModule, ConfigService } from "@nestjs/config";
import { LoggerModule } from "nestjs-pino";
import { AiModule } from "./ai/ai.module";
import { BillingWorkerModule } from "./billing/billing.module";
import { parseWorkerEnv, type WorkerEnv } from "./config/env";
import { DiagnosticsModule } from "./diagnostics/diagnostics.module";
import { DocumentsModule } from "./documents/documents.module";
import { EmailWorkerModule } from "./email/email.module";
import { ExampleModule } from "./example/example.module";
import { OpsModule } from "./ops/ops.module";
import { OsWorkerModule } from "./os/os.module";
import { ReportsModule } from "./reports/reports.module";

@Module({
  imports: [
    ConfigModule.forRoot({
      isGlobal: true,
      envFilePath: ["../../.env", ".env"],
      validate: (source) => parseWorkerEnv(source),
    }),
    LoggerModule.forRootAsync({
      inject: [ConfigService],
      useFactory: (config: ConfigService<WorkerEnv, true>) => {
        const level = config.get("LOG_LEVEL", { infer: true });
        const nodeEnv = config.get("NODE_ENV", { infer: true });
        return {
          pinoHttp: {
            level,
            // Parity with API logger — worker jobs must not emit secrets/tokens.
            redact: {
              paths: [
                "req.headers.authorization",
                "req.headers.cookie",
                "req.body.password",
                "req.body.token",
                "req.body.csrfToken",
                "KORAPAY_SECRET_KEY",
                "OPENAI_API_KEY",
                "RESEND_API_KEY",
                "RESEND_WEBHOOK_SECRET",
                'res.headers["set-cookie"]',
              ],
              censor: "[Redacted]",
            },
            transport:
              nodeEnv === "development"
                ? {
                    target: "pino-pretty",
                    options: { singleLine: true, translateTime: "SYS:standard" },
                  }
                : undefined,
          },
        };
      },
    }),
    BullModule.forRootAsync({
      inject: [ConfigService],
      useFactory: (config: ConfigService<WorkerEnv, true>) => ({
        connection: {
          host: config.get("REDIS_HOST", { infer: true }),
          port: config.get("REDIS_PORT", { infer: true }),
          password: config.get("REDIS_PASSWORD", { infer: true }),
          maxRetriesPerRequest: null,
        },
      }),
    }),
    ExampleModule,
    OpsModule,
    OsWorkerModule,
    BillingWorkerModule,
    DocumentsModule,
    EmailWorkerModule,
    DiagnosticsModule,
    AiModule,
    ReportsModule,
  ],
})
export class AppModule {}
