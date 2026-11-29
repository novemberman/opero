"use client";

import type { GuideSuggestedQuestion } from "../../lib/guide/guide-context";
import { cn } from "../../lib/cn";

export function GuideSuggestedQuestions({
  questions,
  activeQuestionId,
  onSelect,
}: {
  questions: GuideSuggestedQuestion[];
  activeQuestionId?: string | null;
  onSelect: (question: GuideSuggestedQuestion) => void;
}) {
  if (questions.length === 0) return null;

  return (
    <div data-testid="guide-suggested-questions">
      <p className="text-[11px] font-semibold uppercase tracking-[0.12em] text-text-secondary">
        Suggested questions
      </p>
      <ul className="mt-2 space-y-1.5">
        {questions.map((question) => {
          const active = question.id === activeQuestionId;
          return (
            <li key={question.id}>
              <button
                type="button"
                className={cn(
                  "w-full rounded-lg border px-3 py-2 text-left text-sm transition-colors",
                  "focus-visible:outline focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-focus",
                  active
                    ? "border-emerald/40 bg-emerald/10 text-navy"
                    : "border-border bg-surface text-navy hover:bg-hover",
                )}
                aria-pressed={active}
                onClick={() => onSelect(question)}
                data-testid="guide-suggested-question"
                data-question-id={question.id}
              >
                <span className="font-medium">{question.label}</span>
                <span className="mt-0.5 block text-[11px] uppercase tracking-wide text-text-secondary">
                  {question.mode.replace("_", " ")}
                </span>
              </button>
            </li>
          );
        })}
      </ul>
    </div>
  );
}
