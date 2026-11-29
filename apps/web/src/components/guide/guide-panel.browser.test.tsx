/** @vitest-environment happy-dom */
import { cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import { createElement, type ReactNode } from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { GuideEntry, GuideSuggestedQuestion } from "../../lib/guide/guide-context";
import { GuideFab } from "./guide-fab";
import { GuidePanel } from "./guide-panel";
import { GuideProvider } from "./guide-provider";

vi.mock("next/navigation", () => ({
  usePathname: () => "/organizations/org-1/documents/doc-1",
}));

vi.mock("next/link", () => ({
  default: ({
    href,
    children,
    ...props
  }: {
    href: string;
    children: ReactNode;
    [key: string]: unknown;
  }) => createElement("a", { href, ...props }, children),
}));

beforeEach(() => {
  Object.defineProperty(window, "matchMedia", {
    writable: true,
    value: (query: string) => ({
      matches: false,
      media: query,
      onchange: null,
      addEventListener: () => undefined,
      removeEventListener: () => undefined,
      addListener: () => undefined,
      removeListener: () => undefined,
      dispatchEvent: () => false,
    }),
  });
});

const ORG = "org-1";

const entry: GuideEntry = {
  id: "topic.unmapped_entities.explain",
  topic: "unmapped_entities",
  title: "Unmapped monetary figures",
  body: ["Unmapped lines cannot drive diagnostics until mapped.", "Guide cannot map for you."],
  suggestedFollowUps: ["How do I filter?"],
  evidenceLinks: [
    {
      label: "Open figure evidence",
      href: `/organizations/${ORG}/documents/doc-1?line=line-1`,
      pageNumber: 1,
      evidenceKeyTruncated: "ev-key…",
    },
  ],
  nextSteps: [
    {
      label: "Open document review",
      href: `/organizations/${ORG}/documents/doc-1`,
      reason: "Continue review",
    },
  ],
  progressHint: "Review progress: 1 confirmed · 2 pending · 1 unmapped",
};

const questions: GuideSuggestedQuestion[] = [
  {
    id: "q.unmapped_entities.why",
    topic: "unmapped_entities",
    label: "Why is this unmapped?",
    mode: "explain",
  },
];

describe("GuideFab + GuidePanel accessibility", () => {
  afterEach(() => {
    cleanup();
  });

  it("FAB exposes expanded state and panel has dialog semantics", () => {
    const onClose = vi.fn();
    const onSelect = vi.fn();
    render(
      createElement(
        "div",
        null,
        createElement(GuideFab, { open: false, onClick: () => undefined }),
        createElement(GuidePanel, {
          open: true,
          isMobile: false,
          orgId: ORG,
          entry,
          progress: {
            chip: entry.progressHint!,
            liveMessage: entry.progressHint!,
          },
          questions,
          activeQuestionId: questions[0]!.id,
          mode: "explain",
          onModeChange: () => undefined,
          onSelectQuestion: onSelect,
          onClose,
        }),
      ),
    );

    const fab = screen.getByTestId("guide-fab");
    expect(fab.getAttribute("aria-expanded")).toBe("false");
    expect(fab.getAttribute("aria-label")).toBe("Open Opero Guide");

    const panel = screen.getByTestId("guide-panel");
    expect(panel.getAttribute("role")).toBe("dialog");
    expect(panel.getAttribute("aria-modal")).toBe("true");
    expect(screen.getByText("Opero Guide")).toBeTruthy();
    expect(screen.getByText("Deterministic help")).toBeTruthy();
    expect(screen.getByTestId("guide-suggested-questions")).toBeTruthy();
    expect(screen.getByTestId("guide-explanation-view")).toBeTruthy();
    expect(screen.getByTestId("guide-evidence-link").getAttribute("href")).toBe(
      `/organizations/${ORG}/documents/doc-1?line=line-1`,
    );

    fireEvent.keyDown(window, { key: "Escape" });
    expect(onClose).toHaveBeenCalled();
  });

  it("supports Explain / Understand / Next Step mode tabs", () => {
    const onModeChange = vi.fn();
    render(
      createElement(GuidePanel, {
        open: true,
        isMobile: false,
        orgId: ORG,
        entry,
        progress: null,
        questions,
        activeQuestionId: questions[0]!.id,
        mode: "explain",
        onModeChange,
        onSelectQuestion: () => undefined,
        onClose: () => undefined,
      }),
    );

    fireEvent.click(screen.getByTestId("guide-mode-next_step"));
    expect(onModeChange).toHaveBeenCalledWith("next_step");
    fireEvent.click(screen.getByTestId("guide-mode-understand"));
    expect(onModeChange).toHaveBeenCalledWith("understand");
  });

  it("mobile sheet renders backdrop and data-mobile flag", () => {
    const onClose = vi.fn();
    render(
      createElement(GuidePanel, {
        open: true,
        isMobile: true,
        orgId: ORG,
        entry,
        progress: null,
        questions,
        activeQuestionId: null,
        mode: "explain",
        onModeChange: () => undefined,
        onSelectQuestion: () => undefined,
        onClose,
      }),
    );
    expect(screen.getByTestId("guide-panel").getAttribute("data-mobile")).toBe("true");
    expect(screen.getByTestId("guide-backdrop")).toBeTruthy();
    fireEvent.click(screen.getByTestId("guide-backdrop"));
    expect(onClose).toHaveBeenCalled();
  });
});

describe("GuideProvider feature flag gating", () => {
  const original = process.env.NEXT_PUBLIC_GUIDE_V1;

  afterEach(() => {
    cleanup();
    if (original === undefined) delete process.env.NEXT_PUBLIC_GUIDE_V1;
    else process.env.NEXT_PUBLIC_GUIDE_V1 = original;
  });

  beforeEach(() => {
    cleanup();
  });

  it("hides assistant chrome when flag is OFF", () => {
    delete process.env.NEXT_PUBLIC_GUIDE_V1;
    render(createElement(GuideProvider, { orgId: ORG }, createElement("div", null, "workspace")));
    expect(screen.queryByTestId("guide-fab")).toBeNull();
    expect(screen.queryByTestId("guide-panel")).toBeNull();
  });

  it("opens and closes when forceEnabled", () => {
    render(
      createElement(GuideProvider, { orgId: ORG, forceEnabled: true }, createElement("div", null, "workspace")),
    );
    const fab = screen.getByTestId("guide-fab");
    expect(fab.getAttribute("aria-expanded")).toBe("false");
    fireEvent.click(fab);
    expect(screen.getByTestId("guide-panel")).toBeTruthy();
    expect(screen.getByTestId("guide-fab").getAttribute("aria-expanded")).toBe("true");
    fireEvent.click(screen.getByTestId("guide-close"));
    expect(screen.queryByTestId("guide-panel")).toBeNull();
  });

  it("keeps suggested questions after minimize (context retained)", () => {
    render(
      createElement(GuideProvider, { orgId: ORG, forceEnabled: true }, createElement("div", null, "workspace")),
    );
    fireEvent.click(screen.getByTestId("guide-fab"));
    const panel = screen.getByTestId("guide-panel");
    expect(within(panel).getByTestId("guide-suggested-questions")).toBeTruthy();
    fireEvent.click(screen.getByTestId("guide-close"));
    fireEvent.click(screen.getByTestId("guide-fab"));
    expect(screen.getByTestId("guide-suggested-questions")).toBeTruthy();
  });
});
