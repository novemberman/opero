import { Logger } from "@nestjs/common";
import { ConfigService } from "@nestjs/config";
import { assertLiveAiGovernorRuntimeAvailable } from "@opero/ai";
import type { ApiEnv } from "../config/env";

const logger = new Logger("AiGovernorBootstrap");

/** Fail closed at API boot when live OpenAI / acceptance mode needs the governor. */
export function assertApiAiGovernorBootstrap(config: ConfigService<ApiEnv, true>): void {
  const provider = config.get("AI_PROVIDER", { infer: true });
  const acceptanceMode = config.get("AI_ACCEPTANCE_MODE", { infer: true });
  if (provider !== "openai" && !acceptanceMode) {
    return;
  }

  assertLiveAiGovernorRuntimeAvailable();

  const appVersion = config.get("APP_VERSION", { infer: true });
  const railwaySha = process.env.RAILWAY_GIT_COMMIT_SHA?.trim();
  if (appVersion && railwaySha && appVersion !== railwaySha) {
    throw new Error(
      `APP_VERSION (${appVersion}) does not match RAILWAY_GIT_COMMIT_SHA (${railwaySha}); refusing live-AI / acceptance boot`,
    );
  }

  logger.log(
    `AI cost governor runtime verified (provider=${provider}, acceptanceMode=${acceptanceMode})`,
  );
}
