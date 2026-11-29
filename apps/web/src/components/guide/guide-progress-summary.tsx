"use client";

import type { GuideProgressSummary } from "../../lib/guide/guide-progress";

export function GuideProgressSummaryView({
  progress,
}: {
  progress: GuideProgressSummary | null;
}) {
  if (!progress) return null;

  return (
    <div
      className="rounded-xl border border-gold/30 bg-gold/10 px-3 py-2"
      data-testid="guide-progress-summary"
    >
      <p className="text-[11px] font-semibold uppercase tracking-[0.12em] text-navy">
        Progress
      </p>
      <p className="mt-1 text-sm font-medium text-navy">{progress.chip}</p>
      {progress.detail ? (
        <p className="mt-0.5 text-xs text-text-secondary">{progress.detail}</p>
      ) : null}
      <p className="sr-only" aria-live="polite">
        {progress.liveMessage}
      </p>
    </div>
  );
}
