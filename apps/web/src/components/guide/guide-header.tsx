"use client";

import { Badge, Button } from "../ui";

export function GuideHeader({
  titleId,
  onClose,
  progressChip,
}: {
  titleId: string;
  onClose: () => void;
  progressChip?: string | null;
}) {
  return (
    <div className="flex items-start justify-between gap-3 border-b border-border px-4 py-3">
      <div className="min-w-0 space-y-1">
        <div className="flex flex-wrap items-center gap-2">
          <h2 id={titleId} className="text-base font-semibold text-navy">
            Opero Guide
          </h2>
          <Badge tone="gold">Deterministic help</Badge>
        </div>
        <p className="text-xs text-text-secondary">
          In-app guide · not AI-generated interpretation
        </p>
        {progressChip ? (
          <p className="truncate text-xs font-medium text-navy/80" data-testid="guide-header-progress">
            {progressChip}
          </p>
        ) : null}
      </div>
      <Button
        variant="ghost"
        size="sm"
        onClick={onClose}
        aria-label="Close Opero Guide"
        data-testid="guide-close"
      >
        Close
      </Button>
    </div>
  );
}
