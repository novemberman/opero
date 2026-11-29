"use client";

import Link from "next/link";
import type { GuideEvidenceRef } from "../../lib/guide/guide-context";
import { isAuthorizedGuideHref } from "../../lib/guide/guide-evidence";

export function GuideEvidenceLink({
  link,
  orgId,
  onNavigate,
}: {
  link: GuideEvidenceRef;
  orgId: string;
  onNavigate?: () => void;
}) {
  if (!isAuthorizedGuideHref(link.href, orgId)) {
    return null;
  }

  const meta = [
    link.pageNumber != null ? `page ${link.pageNumber}` : null,
    link.sheetName ? `sheet ${link.sheetName}` : null,
    link.cellRef ? `cell ${link.cellRef}` : null,
    link.evidenceKeyTruncated ? `key ${link.evidenceKeyTruncated}` : null,
  ]
    .filter(Boolean)
    .join(" · ");

  return (
    <Link
      href={link.href}
      className="block rounded-lg border border-border bg-surface-sunken px-3 py-2 text-sm text-navy no-underline hover:bg-hover"
      onClick={onNavigate}
      data-testid="guide-evidence-link"
    >
      <span className="font-medium">{link.label}</span>
      {meta ? <span className="mt-0.5 block text-xs text-text-secondary">{meta}</span> : null}
    </Link>
  );
}
