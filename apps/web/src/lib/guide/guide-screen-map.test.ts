import { describe, expect, it } from "vitest";
import { mapPathnameToGuideScreen, prioritizeTopicsForContext } from "./guide-screen-map";

const ORG = "org-1";

describe("mapPathnameToGuideScreen", () => {
  it("maps primary review routes", () => {
    expect(mapPathnameToGuideScreen(`/organizations/${ORG}/documents/doc-1`).screen).toBe(
      "document_review",
    );
    expect(mapPathnameToGuideScreen(`/organizations/${ORG}/documents`).screen).toBe(
      "documents_list",
    );
    expect(mapPathnameToGuideScreen(`/organizations/${ORG}/readiness`).screen).toBe("readiness");
    expect(mapPathnameToGuideScreen(`/organizations/${ORG}/diagnostics/run-1`).screen).toBe(
      "diagnostic_run",
    );
    expect(mapPathnameToGuideScreen(`/organizations/${ORG}/reports/r-1`).screen).toBe(
      "report_detail",
    );
  });

  it("maps billing and settings to workspace_other", () => {
    expect(mapPathnameToGuideScreen(`/organizations/${ORG}/billing`).screen).toBe(
      "workspace_other",
    );
    expect(mapPathnameToGuideScreen(`/organizations/${ORG}/members`).screen).toBe(
      "workspace_other",
    );
    expect(mapPathnameToGuideScreen(`/organizations/${ORG}/ai`).screen).toBe("workspace_other");
  });
});

describe("prioritizeTopicsForContext", () => {
  it("boosts unmapped and blocked readiness topics", () => {
    const ordered = prioritizeTopicsForContext(
      ["extracted_figures", "human_confirmation", "xray_readiness"],
      {
        preferredFilter: "unmapped_monetary",
        readinessStatus: "BLOCKED",
        unmappedMonetary: 2,
      },
    );
    expect(ordered[0]).toBe("unmapped_entities");
    expect(ordered).toContain("xray_readiness");
  });
});
