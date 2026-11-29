/**
 * Opero Guide V1 feature flag.
 * Defaults OFF until explicitly enabled.
 * Does not arm uploads, AI, email, or checkout.
 *
 * Production Docker builds omit NEXT_PUBLIC_* at compile time; the browser reads
 * the runtime value injected by PublicEnvScript (`window.__OPERO_PUBLIC_ENV__`).
 */

import {
  OPERO_PUBLIC_ENV_GLOBAL,
  readGuideV1EnabledFromProcessEnv,
} from "../public-env";

type EnvMap = Record<string, string | undefined>;

const TRUTHY = new Set(["1", "true", "on", "yes"]);

/**
 * Returns true only when Guide V1 is explicitly enabled.
 * Missing / empty / any other value → disabled.
 */
export function isGuideV1Enabled(env?: EnvMap): boolean {
  if (env) {
    const raw = (env.NEXT_PUBLIC_GUIDE_V1 ?? env.GUIDE_V1)?.trim().toLowerCase();
    if (!raw) return false;
    return TRUTHY.has(raw);
  }

  if (typeof window !== "undefined") {
    const injected = window[OPERO_PUBLIC_ENV_GLOBAL]?.guideV1;
    if (typeof injected === "boolean") return injected;
  }

  return readGuideV1EnabledFromProcessEnv(process.env);
}

/** Env key documented for owner-controlled enablement. */
export const GUIDE_V1_ENV_KEY = "NEXT_PUBLIC_GUIDE_V1" as const;
