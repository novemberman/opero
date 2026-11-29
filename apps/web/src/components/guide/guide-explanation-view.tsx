"use client";

import Link from "next/link";
import type { GuideEntry, GuideInteractionMode } from "../../lib/guide/guide-context";
import { isAuthorizedGuideHref } from "../../lib/guide/guide-evidence";
import { GuideEvidenceLink } from "./guide-evidence-link";
import { cn } from "../../lib/cn";

const MODES: Array<{ id: GuideInteractionMode; label: string }> = [
  { id: "explain", label: "Explain" },
  { id: "understand", label: "Understand" },
  { id: "next_step", label: "Next Step" },
];

export function GuideExplanationView({
  entry,
  orgId,
  mode,
  onModeChange,
  onNavigate,
}: {
  entry: GuideEntry;
  orgId: string;
  mode: GuideInteractionMode;
  onModeChange: (mode: GuideInteractionMode) => void;
  onNavigate?: () => void;
}) {
  return (
    <div className="space-y-4" data-testid="guide-explanation-view" data-topic={entry.topic}>
      <div
        role="tablist"
        aria-label="Guide interaction mode"
        className="flex flex-wrap gap-1 rounded-full border border-border bg-surface-sunken p-1"
      >
        {MODES.map((item) => {
          const selected = item.id === mode;
          return (
            <button
              key={item.id}
              type="button"
              role="tab"
              aria-selected={selected}
              className={cn(
                "min-h-9 flex-1 rounded-full px-3 text-sm font-semibold transition-colors",
                "focus-visible:outline focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-focus",
                selected ? "bg-navy text-text-inverse" : "text-text-secondary hover:bg-hover",
              )}
              onClick={() => onModeChange(item.id)}
              data-testid={`guide-mode-${item.id}`}
            >
              {item.label}
            </button>
          );
        })}
      </div>

      <div>
        <h3 className="text-sm font-semibold text-navy">{entry.title}</h3>
        <div className="mt-2 space-y-2 text-sm text-text-secondary">
          {entry.body.map((paragraph, index) => (
            <p key={`${entry.id}-${index}`}>{paragraph}</p>
          ))}
        </div>
      </div>

      {entry.evidenceLinks.length > 0 ? (
        <div className="space-y-2">
          <p className="text-[11px] font-semibold uppercase tracking-[0.12em] text-text-secondary">
            Source evidence
          </p>
          {entry.evidenceLinks.map((link) => (
            <GuideEvidenceLink
              key={`${link.href}-${link.label}`}
              link={link}
              orgId={orgId}
              onNavigate={onNavigate}
            />
          ))}
        </div>
      ) : null}

      {(mode === "next_step" || entry.nextSteps.length > 0) && entry.nextSteps.length > 0 ? (
        <div className="space-y-2">
          <p className="text-[11px] font-semibold uppercase tracking-[0.12em] text-text-secondary">
            Next steps (read-only)
          </p>
          <ul className="space-y-1.5">
            {entry.nextSteps.map((step) => {
              if (!isAuthorizedGuideHref(step.href, orgId)) return null;
              return (
                <li key={`${step.href}-${step.label}`}>
                  <Link
                    href={step.href}
                    className="block rounded-lg border border-border px-3 py-2 text-sm text-navy no-underline hover:bg-hover"
                    onClick={onNavigate}
                    data-testid="guide-next-step"
                  >
                    <span className="font-medium">{step.label}</span>
                    <span className="mt-0.5 block text-xs text-text-secondary">{step.reason}</span>
                  </Link>
                </li>
              );
            })}
          </ul>
        </div>
      ) : null}

      {entry.suggestedFollowUps.length > 0 ? (
        <div>
          <p className="text-[11px] font-semibold uppercase tracking-[0.12em] text-text-secondary">
            Related
          </p>
          <ul className="mt-1 list-disc space-y-1 pl-4 text-xs text-text-secondary">
            {entry.suggestedFollowUps.map((item) => (
              <li key={item}>{item}</li>
            ))}
          </ul>
        </div>
      ) : null}
    </div>
  );
}
