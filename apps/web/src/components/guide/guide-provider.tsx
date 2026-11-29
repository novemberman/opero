"use client";

import { usePathname } from "next/navigation";
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from "react";
import type {
  GuideEntry,
  GuideInteractionMode,
  GuideScreenContext,
  GuideSuggestedQuestion,
} from "../../lib/guide/guide-context";
import { isGuideV1Enabled } from "../../lib/guide/guide-feature-flag";
import { summarizeGuideProgress } from "../../lib/guide/guide-progress";
import {
  resolveGuideEntry,
  resolveSuggestedQuestions,
} from "../../lib/guide/guide-resolver";
import { mapPathnameToGuideScreen } from "../../lib/guide/guide-screen-map";
import { GuideFab } from "./guide-fab";
import { GuidePanel } from "./guide-panel";

type GuideProviderValue = {
  enabled: boolean;
  open: boolean;
  setOpen: (open: boolean) => void;
  publishContext: (context: GuideScreenContext | null) => void;
  screenContext: GuideScreenContext | null;
};

const GuideContext = createContext<GuideProviderValue | null>(null);

function useIsMobileSheet(breakpointPx = 768): boolean {
  const [mobile, setMobile] = useState(false);
  useEffect(() => {
    const mq = window.matchMedia(`(max-width: ${breakpointPx - 1}px)`);
    const update = () => setMobile(mq.matches);
    update();
    mq.addEventListener("change", update);
    return () => mq.removeEventListener("change", update);
  }, [breakpointPx]);
  return mobile;
}

export function GuideProvider({
  orgId,
  children,
  /** Test / design-system override. Production uses env flag only. */
  forceEnabled,
}: {
  orgId: string;
  children?: ReactNode;
  forceEnabled?: boolean;
}) {
  const pathname = usePathname() ?? "";
  const enabled = forceEnabled ?? isGuideV1Enabled();
  const [open, setOpenState] = useState(false);
  const [published, setPublished] = useState<GuideScreenContext | null>(null);
  const [mode, setMode] = useState<GuideInteractionMode>("explain");
  const [activeQuestionId, setActiveQuestionId] = useState<string | null>(null);
  const [activeTopic, setActiveTopic] = useState<GuideSuggestedQuestion["topic"] | null>(null);
  const fabRef = useRef<HTMLButtonElement>(null);
  const isMobile = useIsMobileSheet();

  const publishContext = useCallback((context: GuideScreenContext | null) => {
    setPublished(context);
  }, []);

  const setOpen = useCallback((next: boolean) => {
    setOpenState(next);
    if (!next) {
      // Restore focus to FAB after close (a11y).
      queueMicrotask(() => fabRef.current?.focus());
    }
  }, []);

  // Pathname changes refresh suggested topics; keep published context while minimized.
  useEffect(() => {
    setActiveQuestionId(null);
    setActiveTopic(null);
    setMode("explain");
    if (isMobile) setOpenState(false);
  }, [pathname, isMobile]);

  const routeScreen = useMemo(() => mapPathnameToGuideScreen(pathname), [pathname]);

  const screenContext = useMemo<GuideScreenContext>(() => {
    if (published && published.orgId === orgId) {
      return {
        ...published,
        screen: published.screen || routeScreen.screen,
        orgId,
      };
    }
    return { screen: routeScreen.screen, orgId };
  }, [published, orgId, routeScreen.screen]);

  const questions = useMemo(
    () => resolveSuggestedQuestions({ pathname, context: screenContext }),
    [pathname, screenContext],
  );

  const entry = useMemo<GuideEntry | null>(() => {
    const question = questions.find((q) => q.id === activeQuestionId) ?? questions[0] ?? null;
    const topicId = activeTopic ?? question?.topic ?? null;
    if (!topicId && !question) return null;
    return resolveGuideEntry({
      pathname,
      context: screenContext,
      topicId,
      questionId: activeQuestionId ?? question?.id ?? null,
      mode,
    });
  }, [questions, activeQuestionId, activeTopic, pathname, screenContext, mode]);

  const progress = useMemo(() => summarizeGuideProgress(screenContext), [screenContext]);

  const onSelectQuestion = useCallback((question: GuideSuggestedQuestion) => {
    setActiveQuestionId(question.id);
    setActiveTopic(question.topic);
    setMode(question.mode);
  }, []);

  const onNavigate = useCallback(() => {
    if (isMobile) setOpen(false);
  }, [isMobile, setOpen]);

  const value = useMemo<GuideProviderValue>(
    () => ({
      enabled,
      open,
      setOpen,
      publishContext,
      screenContext,
    }),
    [enabled, open, setOpen, publishContext, screenContext],
  );

  return (
    <GuideContext.Provider value={value}>
      {children}
      {enabled ? (
        <>
          <GuideFab
            open={open}
            onClick={() => setOpen(!open)}
            buttonRef={fabRef}
          />
          <GuidePanel
            open={open}
            isMobile={isMobile}
            orgId={orgId}
            entry={entry}
            progress={progress}
            questions={questions}
            activeQuestionId={activeQuestionId ?? questions[0]?.id ?? null}
            mode={mode}
            onModeChange={setMode}
            onSelectQuestion={onSelectQuestion}
            onClose={() => setOpen(false)}
            onNavigate={onNavigate}
          />
        </>
      ) : null}
    </GuideContext.Provider>
  );
}

export function useGuideApi(): GuideProviderValue | null {
  return useContext(GuideContext);
}

/**
 * Publish a read-only screen snapshot into GuideProvider.
 * Safe no-op when Guide is unmounted or the feature flag is off.
 * Context is retained while the assistant is minimized.
 */
export function useGuideContext(context: GuideScreenContext | null): void {
  const api = useGuideApi();
  const publish = api?.publishContext;
  const contextRef = useRef(context);
  contextRef.current = context;

  // Stable signature over safe fields only (counts / ids / kinds — never amounts).
  const signature = context
    ? [
        context.screen,
        context.orgId,
        context.documentId ?? "",
        context.runId ?? "",
        context.reportId ?? "",
        context.preferredFilter ?? "",
        context.focusedLineId ?? "",
        context.readinessStatus ?? "",
        context.healthScoreKind ?? "",
        context.reportStatus ?? "",
        context.metadata?.confirmed ?? "",
        context.metadata?.statementType ?? "",
        context.summary?.confirmed ?? "",
        context.summary?.pendingMonetary ?? "",
        context.summary?.unmappedMonetary ?? "",
        context.summary?.scaleConfidenceAttention ?? "",
        context.summary?.scaleConfirmationRequired ?? "",
        context.checklistPassCount ?? "",
        context.checklistFailCount ?? "",
        context.hasLimitations ?? "",
        (context.includedDimensionLabels ?? []).join(","),
        (context.excludedDimensionLabels ?? []).join(","),
        (context.readinessIssues ?? []).map((i) => i.code).join(","),
        (context.evidenceLinks ?? []).map((l) => l.href).join(","),
      ].join("|")
    : "";

  useEffect(() => {
    if (!publish) return;
    publish(contextRef.current);
    return () => {
      publish(null);
    };
  }, [publish, signature]);
}
