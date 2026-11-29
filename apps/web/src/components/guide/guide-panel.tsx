"use client";

import { useEffect, useId, useRef } from "react";
import type {
  GuideEntry,
  GuideInteractionMode,
  GuideSuggestedQuestion,
} from "../../lib/guide/guide-context";
import type { GuideProgressSummary } from "../../lib/guide/guide-progress";
import { cn } from "../../lib/cn";
import { GuideExplanationView } from "./guide-explanation-view";
import { GuideHeader } from "./guide-header";
import { GuideProgressSummaryView } from "./guide-progress-summary";
import { GuideSuggestedQuestions } from "./guide-suggested-questions";

export function GuidePanel({
  open,
  isMobile,
  orgId,
  entry,
  progress,
  questions,
  activeQuestionId,
  mode,
  onModeChange,
  onSelectQuestion,
  onClose,
  onNavigate,
}: {
  open: boolean;
  isMobile: boolean;
  orgId: string;
  entry: GuideEntry | null;
  progress: GuideProgressSummary | null;
  questions: GuideSuggestedQuestion[];
  activeQuestionId: string | null;
  mode: GuideInteractionMode;
  onModeChange: (mode: GuideInteractionMode) => void;
  onSelectQuestion: (question: GuideSuggestedQuestion) => void;
  onClose: () => void;
  onNavigate?: () => void;
}) {
  const titleId = useId();
  const panelRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    const node = panelRef.current;
    if (!node) return;
    const focusable = node.querySelector<HTMLElement>(
      'button, [href], input, select, textarea, [tabindex]:not([tabindex="-1"])',
    );
    focusable?.focus();
  }, [open]);

  useEffect(() => {
    if (!open) return;
    function onKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") {
        event.preventDefault();
        onClose();
      }
    }
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [open, onClose]);

  if (!open) return null;

  return (
    <div
      className={cn(
        "fixed z-50",
        isMobile ? "inset-0" : "bottom-20 right-5 w-[min(100vw-1.5rem,24rem)]",
      )}
      data-testid="guide-panel-root"
    >
      {isMobile ? (
        <button
          type="button"
          className="absolute inset-0 bg-overlay"
          aria-label="Dismiss Opero Guide"
          onClick={onClose}
          data-testid="guide-backdrop"
        />
      ) : null}

      <div
        ref={panelRef}
        id="opero-guide-panel"
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        className={cn(
          "flex flex-col border border-border bg-surface text-text shadow-lg",
          "motion-safe:transition-transform motion-safe:duration-200",
          isMobile
            ? "absolute inset-x-0 bottom-0 max-h-[90vh] rounded-t-2xl"
            : "max-h-[min(36rem,70vh)] rounded-2xl",
        )}
        data-testid="guide-panel"
        data-mobile={isMobile ? "true" : "false"}
      >
        <GuideHeader titleId={titleId} onClose={onClose} progressChip={progress?.chip} />
        <div className="min-h-0 flex-1 space-y-4 overflow-y-auto px-4 py-3">
          <GuideProgressSummaryView progress={progress} />
          <GuideSuggestedQuestions
            questions={questions}
            activeQuestionId={activeQuestionId}
            onSelect={onSelectQuestion}
          />
          {entry ? (
            <GuideExplanationView
              entry={entry}
              orgId={orgId}
              mode={mode}
              onModeChange={onModeChange}
              onNavigate={onNavigate}
            />
          ) : (
            <p className="text-sm text-text-secondary">
              Choose a suggested question to see a deterministic explanation for this screen.
            </p>
          )}
        </div>
      </div>
    </div>
  );
}
