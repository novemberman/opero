import { assertSafeAttachmentFilename, sanitizeAttachmentFilename } from "./filenames.js";

function emailAttachmentSuffix(
  area: "inbound" | "accepted",
  inboundEmailId: string,
  attachmentId: string,
  filename: string,
): string {
  const safe = sanitizeAttachmentFilename(filename);
  assertSafeAttachmentFilename(safe);
  return `email/${area}/${inboundEmailId}/${attachmentId}/${safe}`;
}

/**
 * Build a quarantine object key for an inbound attachment.
 * Ops mail (organizationId null) uses `email/inbound/...` — never under another tenant prefix.
 * Tenant-scoped mail uses `org/{organizationId}/email/inbound/...`.
 */
export function buildInboundAttachmentQuarantineKey(input: {
  organizationId: string | null | undefined;
  inboundEmailId: string;
  attachmentId: string;
  filename: string;
}): string {
  const suffix = emailAttachmentSuffix(
    "inbound",
    input.inboundEmailId,
    input.attachmentId,
    input.filename,
  );
  if (input.organizationId) {
    return `org/${input.organizationId}/${suffix}`;
  }
  return suffix;
}

/** Accepted (clean) object key after malware scan promotion. */
export function buildInboundAttachmentAcceptedKey(input: {
  organizationId: string | null | undefined;
  inboundEmailId: string;
  attachmentId: string;
  filename: string;
}): string {
  const suffix = emailAttachmentSuffix(
    "accepted",
    input.inboundEmailId,
    input.attachmentId,
    input.filename,
  );
  if (input.organizationId) {
    return `org/${input.organizationId}/${suffix}`;
  }
  return suffix;
}

/**
 * Fail closed if a key does not match the inbound message's tenant scope.
 * Prevents cross-tenant attachment reads/writes.
 */
export function assertInboundAttachmentKeyAccess(input: {
  organizationId: string | null | undefined;
  key: string;
}): void {
  const key = input.key;
  if (key.includes("..") || key.startsWith("/") || key.includes("\\")) {
    throw new Error("Unsafe attachment storage key rejected");
  }
  if (input.organizationId) {
    const prefixes = [
      `org/${input.organizationId}/email/inbound/`,
      `org/${input.organizationId}/email/accepted/`,
    ];
    if (!prefixes.some((prefix) => key.startsWith(prefix))) {
      throw new Error("Attachment key organization mismatch");
    }
    return;
  }
  if (key.startsWith("org/")) {
    throw new Error("Ops inbound attachment must not use tenant storage prefix");
  }
  if (!key.startsWith("email/inbound/") && !key.startsWith("email/accepted/")) {
    throw new Error("Attachment key route mismatch");
  }
}
