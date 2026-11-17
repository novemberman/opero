/**
 * Post-build verification that compiled @opero/ai + worker/api dist include the
 * live-AI cost governor. Exit non-zero on mismatch (stale / incomplete build).
 */
import { createRequire } from "node:module";
import { existsSync, readFileSync } from "node:fs";
import { resolve } from "node:path";

const root = resolve(import.meta.dirname, "..");
const require = createRequire(import.meta.url);

function mustExist(rel) {
  const abs = resolve(root, rel);
  if (!existsSync(abs)) {
    throw new Error(`Missing compiled artifact: ${rel}`);
  }
  return abs;
}

function mustContain(rel, needle) {
  const text = readFileSync(mustExist(rel), "utf8");
  if (!text.includes(needle)) {
    throw new Error(`${rel} does not contain ${JSON.stringify(needle)}`);
  }
}

mustExist("packages/ai/dist/acceptance-budget.js");
mustExist("packages/ai/dist/acceptance-guard.js");
mustExist("packages/ai/dist/governor-runtime.js");
mustContain("packages/ai/dist/index.js", "interpretWithAcceptanceGuard");
mustContain("packages/ai/dist/index.js", "assertLiveAiGovernorRuntimeAvailable");
mustContain(
  "apps/worker/dist/ai/execute-ai-interpretation.js",
  "interpretWithAcceptanceGuard",
);
mustContain(
  "apps/worker/dist/ai/execute-ai-interpretation.js",
  "AI_ACCEPTANCE_REQUIRED_FOR_OPENAI",
);
mustContain("apps/worker/dist/ai/ai-interpret.processor.js", "AI_ACCEPTANCE_MODE");
mustExist("apps/worker/dist/ai/acceptance-budget.prisma-store.js");
mustContain(
  "apps/api/dist/ai/run-ai-interpretation-job.js",
  "interpretWithAcceptanceGuard",
);
mustContain("apps/api/dist/ai/run-ai-interpretation-job.js", "AI_ACCEPTANCE_REQUIRED_FOR_OPENAI");

const ai = require(resolve(root, "packages/ai/dist/index.js"));
if (typeof ai.interpretWithAcceptanceGuard !== "function") {
  throw new Error("@opero/ai dist does not export interpretWithAcceptanceGuard");
}
if (typeof ai.assertLiveAiGovernorRuntimeAvailable !== "function") {
  throw new Error("@opero/ai dist does not export assertLiveAiGovernorRuntimeAvailable");
}
ai.assertLiveAiGovernorRuntimeAvailable();

console.log(
  JSON.stringify({
    ok: true,
    governor: "present",
    checked: [
      "packages/ai/dist",
      "apps/worker/dist/ai",
      "apps/api/dist/ai",
    ],
  }),
);
