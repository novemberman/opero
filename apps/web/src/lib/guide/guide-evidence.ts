/**
 * Evidence deep-link helpers for Opero Guide V1.
 * In-app org-scoped routes only — never invent privileged URLs.
 */

import type { GuideEvidenceRef } from "./guide-context";

const ABSOLUTE_URL = /^[a-z][a-z0-9+.-]*:/i;

/**
 * Authorize an evidence/next-step href for the current org.
 * Allows only relative in-app paths under `/organizations/{orgId}/…`
 * (or the org root). Rejects absolute/external URLs and cross-tenant paths.
 */
export function isAuthorizedGuideHref(href: string, orgId: string): boolean {
  if (!href || !orgId) return false;
  if (ABSOLUTE_URL.test(href)) return false;
  if (href.includes("//")) return false;
  if (href.includes("\\")) return false;
  if (!href.startsWith("/")) return false;

  const path = href.split(/[?#]/)[0] ?? href;
  const prefix = `/organizations/${orgId}`;
  return path === prefix || path.startsWith(`${prefix}/`);
}

/** Truncate opaque evidence keys for display — never include amounts. */
export function truncateEvidenceKey(key: string | null | undefined, max = 8): string | undefined {
  if (!key) return undefined;
  const trimmed = key.trim();
  if (!trimmed) return undefined;
  return trimmed.length <= max ? trimmed : `${trimmed.slice(0, max)}…`;
}

export function buildDocumentLineEvidenceRef(input: {
  orgId: string;
  documentId: string;
  lineId: string;
  label?: string;
  pageNumber?: number | null;
  sheetName?: string | null;
  cellRef?: string | null;
  evidenceKey?: string | null;
}): GuideEvidenceRef | null {
  const href = `/organizations/${input.orgId}/documents/${input.documentId}?line=${encodeURIComponent(input.lineId)}`;
  if (!isAuthorizedGuideHref(href, input.orgId)) return null;
  return {
    label: input.label ?? "Open figure evidence",
    href,
    pageNumber: input.pageNumber ?? null,
    sheetName: input.sheetName ?? null,
    cellRef: input.cellRef ?? null,
    evidenceKeyTruncated: truncateEvidenceKey(input.evidenceKey),
  };
}

export function filterAuthorizedEvidenceLinks(
  links: readonly GuideEvidenceRef[],
  orgId: string,
): GuideEvidenceRef[] {
  return links.filter((link) => isAuthorizedGuideHref(link.href, orgId));
}

export function filterAuthorizedNextSteps<T extends { href: string }>(
  steps: readonly T[],
  orgId: string,
): T[] {
  return steps.filter((step) => isAuthorizedGuideHref(step.href, orgId));
}
