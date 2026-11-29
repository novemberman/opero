/**
 * Opero Guide V1 feature flag.
 * Defaults OFF in every environment until explicitly enabled (local/dev only for now).
 * Does not arm uploads, AI, email, or checkout.
 */

type EnvMap = Record<string, string | undefined>;

const TRUTHY = new Set(["1", "true", "on", "yes"]);

/**
 * Returns true only when NEXT_PUBLIC_GUIDE_V1 is an explicit truthy value.
 * Missing / empty / any other value → disabled.
 *
 * Uses a static `process.env.NEXT_PUBLIC_GUIDE_V1` read (when env is omitted)
 * so Next.js can inline the public flag into client bundles.
 */
export function isGuideV1Enabled(env?: EnvMap): boolean {
  const raw = (
    env ? env.NEXT_PUBLIC_GUIDE_V1 : process.env.NEXT_PUBLIC_GUIDE_V1
  )
    ?.trim()
    .toLowerCase();
  if (!raw) return false;
  return TRUTHY.has(raw);
}

/** Env key documented for owner-controlled enablement. */
export const GUIDE_V1_ENV_KEY = "NEXT_PUBLIC_GUIDE_V1" as const;
