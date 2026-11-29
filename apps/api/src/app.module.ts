import { randomUUID } from "node:crypto";
import { BullModule } from "@nestjs/bullmq";
import { MiddlewareConsumer, Module, NestModule } from "@nestjs/common";
import { ConfigModule, ConfigService } from "@nestjs/config";
import { APP_GUARD } from "@nestjs/core";
import { ThrottlerGuard, ThrottlerModule } from "@nestjs/throttler";
import { LoggerModule } from "nestjs-pino";
import { AiModule } from "./ai/ai.module";
import { AuditModule } from "./audit/audit.module";
import { AuthModule } from "./auth/auth.module";
import { CsrfMiddleware } from "./auth/csrf.middleware";
import { AuthorizationModule } from "./authorization/authorization.module";
import { BillingModule } from "./billing/billing.module";
import { CorrelationIdMiddleware } from "./common/correlation-id.middleware";
import { parseApiEnv, type ApiEnv } from "./config/env";
import { DatabaseModule } from "./database/database.module";
import { DiagnosticsModule } from "./diagnostics/diagnostics.module";
import { DocumentsModule } from "./documents/documents.module";
import { EmailModule } from "./email/email.module";
import { HealthModule } from "./health/health.module";
import { OrganizationsModule } from "./organizations/organizations.module";
import { OsModule } from "./os/os.module";
import { PilotModule } from "./pilot/pilot.module";
import { ReadinessModule } from "./readiness/readiness.module";
import { ReconciliationModule } from "./reconciliation/reconciliation.module";
import { ReportsModule } from "./reports/reports.module";
import { StatementsModule } from "./statements/statements.module";
import { StorageModule } from "./storage/storage.module";

@Module({
  imports: [
    ConfigModule.forRoot({
      isGlobal: true,
      envFilePath: ["../../.env", ".env"],
      validate: (source) => parseApiEnv(source),
    }),
    ThrottlerModule.forRootAsync({
      inject: [ConfigService],
      useFactory: (config: ConfigService<ApiEnv, true>) => {
        const loginLimit = config.get("AUTH_LOGIN_THROTTLE_LIMIT", { infer: true });
        const loginTtl = config.get("AUTH_LOGIN_THROTTLE_TTL_MS", { infer: true });
        return {
          skipIf: () => config.get("AUTH_THROTTLE_DISABLED", { infer: true }) === true,
          throttlers: [
            { name: "default", ttl: 60_000, limit: 120 },
            { name: "login", ttl: loginTtl, limit: loginLimit },
          ],
        };
      },
    }),
    BullModule.forRootAsync({
      inject: [ConfigService],
      useFactory: (config: ConfigService<ApiEnv, true>) => ({
        connection: {
          host: config.get("REDIS_HOST", { infer: true }),
          port: config.get("REDIS_PORT", { infer: true }),
          password: config.get("REDIS_PASSWORD", { infer: true }),
          maxRetriesPerRequest: null,
        },
      }),
    }),
    LoggerModule.forRootAsync({
      inject: [ConfigService],
      useFactory: (config: ConfigService<ApiEnv, true>) => {
        const level = config.get("LOG_LEVEL", { infer: true });
        const nodeEnv = config.get("NODE_ENV", { infer: true });
        return {
          pinoHttp: {
            level,
            genReqId: (req): string => {
              const existing = (req as { requestId?: string }).requestId;
              return typeof existing === "string" && existing.length > 0
                ? existing
                : randomUUID();
            },
            redact: {
              paths: [
                "req.headers.authorization",
                "req.headers.cookie",
                "req.body.password",
                "req.body.token",
                "req.body.csrfToken",
                "req.headers.authorization",
                "KORAPAY_SECRET_KEY",
                "RESEND_API_KEY",
                "RESEND_WEBHOOK_SECRET",
                'res.headers["set-cookie"]',
              ],
              censor: "[Redacted]",
            },
            serializers: {
              req(req) {
                return {
                  id: req.id,
                  method: req.method,
                  url: req.url,
                  query: req.query,
                  params: req.params,
                  headers: {
                    host: req.headers.host,
                    "user-agent": req.headers["user-agent"],
                    "content-type": req.headers["content-type"],
                    origin: req.headers.origin,
                  },
                  remoteAddress: req.remoteAddress,
                  remotePort: req.remotePort,
                };
              },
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
    DatabaseModule,
    StorageModule,
    AuditModule,
    AuthorizationModule,
    AuthModule,
    OrganizationsModule,
    OsModule,
    PilotModule,
    DocumentsModule,
    EmailModule,
    DiagnosticsModule,
    StatementsModule,
    ReconciliationModule,
    ReadinessModule,
    AiModule,
    ReportsModule,
    BillingModule,
    HealthModule,
  ],
  providers: [
    {
      provide: APP_GUARD,
      useClass: ThrottlerGuard,
    },
  ],
})
export class AppModule implements NestModule {
  configure(consumer: MiddlewareConsumer): void {
    consumer.apply(CorrelationIdMiddleware, CsrfMiddleware).forRoutes("*path");
  }
}
