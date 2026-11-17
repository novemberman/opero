import { Logger } from "@nestjs/common";
import { ConfigService } from "@nestjs/config";
import { assertLiveAiGovernorRuntimeAvailable } from "@opero/ai";
import type { WorkerEnv } from "../config/env";

const logger = new Logger("AiGovernorBootstrap");

/**
 * Fail closed at worker boot when live OpenAI or acceptance mode is configured
 * but the compiled governor runtime is missing (stale image / incomplete build).
 */
export function assertWorkerAiGovernorBootstrap(
  config: ConfigService<WorkerEnv, true>,
): void {
  const provider = config.get("AI_PROVIDER", { infer: true });
  const acceptanceMode = config.get("AI_ACCEPTANCE_MODE", { infer: true });
  if (provider !== "openai" && !acceptanceMode) {
    return;
  }

  assertLiveAiGovernorRuntimeAvailable();

  const appVersion = config.get("APP_VERSION", { infer: true });
  const railwaySha = process.env.RAILWAY_GIT_COMMIT_SHA?.trim();
  if (appVersion && railwaySha && appVersion !== railwaySha) {
    // Do not boot a live-AI worker whose stamped APP_VERSION disagrees with the
    // image commit — that mismatch is how M14-B3 ran an ungoverned OpenAI call.
    throw new Error(
      `APP_VERSION (${appVersion}) does not match RAILWAY_GIT_COMMIT_SHA (${railwaySha}); refusing live-AI / acceptance boot`,
    );
  }

  logger.log(
    `AI cost governor runtime verified (provider=${provider}, acceptanceMode=${acceptanceMode})`,
  );
}
