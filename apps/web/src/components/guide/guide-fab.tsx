"use client";

import type { Ref } from "react";
import { cn } from "../../lib/cn";

export function GuideFab({
  open,
  onClick,
  buttonRef,
}: {
  open: boolean;
  onClick: () => void;
  buttonRef?: Ref<HTMLButtonElement>;
}) {
  return (
    <button
      ref={buttonRef}
      type="button"
      className={cn(
        "fixed bottom-5 right-5 z-50 inline-flex min-h-12 items-center gap-2 rounded-full border border-gold/40 bg-navy px-4 text-sm font-semibold text-text-inverse shadow-lg",
        "hover:bg-navy-hover",
        "focus-visible:outline focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-focus",
        "motion-safe:transition-transform motion-safe:duration-200",
        open ? "motion-safe:scale-95" : null,
      )}
      aria-label="Open Opero Guide"
      aria-expanded={open}
      aria-controls="opero-guide-panel"
      onClick={onClick}
      data-testid="guide-fab"
    >
      <span
        aria-hidden
        className="inline-flex size-6 items-center justify-center rounded-full bg-gold text-xs font-bold text-navy"
      >
        ?
      </span>
      Guide
    </button>
  );
}
