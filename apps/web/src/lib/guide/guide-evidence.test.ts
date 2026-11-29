import { describe, expect, it } from "vitest";
import {
  buildDocumentLineEvidenceRef,
  filterAuthorizedEvidenceLinks,
  filterAuthorizedNextSteps,
  isAuthorizedGuideHref,
  truncateEvidenceKey,
} from "./guide-evidence";

const ORG = "org-aaa";
const OTHER = "org-bbb";

describe("guide evidence authorization", () => {
  it("allows only in-app org-scoped relative hrefs", () => {
    expect(isAuthorizedGuideHref(`/organizations/${ORG}/documents/d1`, ORG)).toBe(true);
    expect(isAuthorizedGuideHref(`/organizations/${ORG}/documents/d1?line=x`, ORG)).toBe(true);
    expect(isAuthorizedGuideHref(`/organizations/${OTHER}/documents/d1`, ORG)).toBe(false);
    expect(isAuthorizedGuideHref("https://evil.example/x", ORG)).toBe(false);
    expect(isAuthorizedGuideHref("//evil.example/x", ORG)).toBe(false);
    expect(isAuthorizedGuideHref("/login", ORG)).toBe(false);
  });

  it("builds document line evidence refs and truncates keys", () => {
    const ref = buildDocumentLineEvidenceRef({
      orgId: ORG,
      documentId: "doc-1",
      lineId: "line-1",
      evidenceKey: "evidence-key-abcdef",
      pageNumber: 2,
    });
    expect(ref?.href).toContain(`/organizations/${ORG}/documents/doc-1?line=line-1`);
    expect(ref?.evidenceKeyTruncated).toBe("evidence…");
    expect(truncateEvidenceKey("short")).toBe("short");
  });

  it("filters unauthorized evidence and next-step links", () => {
    const links = filterAuthorizedEvidenceLinks(
      [
        { label: "ok", href: `/organizations/${ORG}/readiness` },
        { label: "bad", href: `/organizations/${OTHER}/readiness` },
        { label: "ext", href: "https://api.openai.com/v1" },
      ],
      ORG,
    );
    expect(links).toHaveLength(1);
    expect(
      filterAuthorizedNextSteps(
        [
          { label: "ok", href: `/organizations/${ORG}/diagnostics`, reason: "x" },
          { label: "bad", href: "javascript:alert(1)", reason: "x" },
        ],
        ORG,
      ),
    ).toHaveLength(1);
  });
});
