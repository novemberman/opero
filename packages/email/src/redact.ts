const SECRET_PATTERNS: RegExp[] = [
  /\bre_[A-Za-z0-9]{8,}\b/g,
  /\bwhsec_[A-Za-z0-9+/=_-]{8,}\b/g,
  /\bBearer\s+[A-Za-z0-9._\-]+/gi,
  /\b[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}\b/gi,
];

/**
 * Redact secrets and email addresses from strings intended for logs/audits.
 * Prefer structured metadata over raw bodies.
 */
export function redactEmailSecrets(input: string): string {
  let out = input;
  for (const pattern of SECRET_PATTERNS) {
    out = out.replace(pattern, "[REDACTED]");
  }
  return out;
}

export function normalizeEmailAddress(raw: string): string {
  const trimmed = raw.trim().toLowerCase();
  const angle = trimmed.match(/<([^>]+)>/);
  return (angle?.[1] ?? trimmed).trim().toLowerCase();
}

/** Safe audit metadata: never include bodies, API keys, or full raw MIME. */
export function buildSafeEmailAuditMetadata(input: {
  templateKey?: string;
  subject?: string;
  toDomain?: string;
  providerMessageId?: string;
  status?: string;
  route?: string;
  eventType?: string;
}): Record<string, string> {
  const out: Record<string, string> = {};
  for (const [key, value] of Object.entries(input)) {
    if (typeof value === "string" && value.length > 0) {
      out[key] = value.slice(0, 256);
    }
  }
  return out;
}
