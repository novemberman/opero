"use client";

import {
  membershipRoleSchema,
  roleHasPermission,
  type DocumentProcessingProgress,
  type MembershipRole,
} from "@opero/shared";
import Link from "next/link";
import { useParams } from "next/navigation";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { ExtractionReviewBoard } from "../../../../../components/extraction-review-board";
import type { ExtractionLine } from "../../../../../components/extraction-line-card";
import { DocumentReviewGuideBridge } from "../../../../../components/guide/guide-context-bridge";
import { ProcessingTimeline } from "../../../../../components/processing-timeline";
import { StatementMetadataPanel } from "../../../../../components/statement-metadata";
import { Alert, Badge, buttonClassName } from "../../../../../components/ui";
import { apiFetch } from "../../../../../lib/api";
import type { ExtractionReviewFilterId } from "../../../../../lib/extraction-review-presentation";
import {
  submitExtractionReview,
  successMessageForReviewAction,
  type ExtractionReviewSubmitInput,
} from "../../../../../lib/extraction-review-submit";

type Extraction = {
  id: string;
  method: string;
  quality: string;
  warnings: string[] | null;
  statements: Array<{
    id: string;
    statementType: string;
    lineItems: ExtractionLine[];
  }>;
};

type StatusPayload = {
  processingStatus?: string;
  scanStatus?: string;
  extractionStatus?: string;
  failureMessage?: string | null;
  progress?: DocumentProcessingProgress;
  message?: string;
};

const TERMINAL = new Set(["READY", "REVIEW_REQUIRED", "REJECTED", "FAILED"]);

export default function DocumentDetailPage() {
  const params = useParams<{ orgId: string; documentId: string }>();
  const { orgId, documentId } = params;
  const [focusLineId, setFocusLineId] = useState<string | null>(null);
  const [status, setStatus] = useState<StatusPayload | null>(null);
  const [extractions, setExtractions] = useState<Extraction[]>([]);
  const [role, setRole] = useState<MembershipRole | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);
  const [submittingLineId, setSubmittingLineId] = useState<string | null>(null);
  const [preferredFilter, setPreferredFilter] = useState<ExtractionReviewFilterId | null>(null);
  const [activeFilter, setActiveFilter] = useState<ExtractionReviewFilterId | null>(null);
  const [startedAt] = useState(() => Date.now());
  const [now, setNow] = useState(() => Date.now());
  const delayRef = useRef(2000);

  const canWrite = role ? roleHasPermission(role, "xray:write") : false;

  const load = useCallback(async () => {
    const [statusRes, extractionRes, orgsRes] = await Promise.all([
      apiFetch<StatusPayload>(`/organizations/${orgId}/documents/${documentId}/status`),
      apiFetch<{ extractions?: Extraction[]; message?: string }>(
        `/organizations/${orgId}/documents/${documentId}/extractions`,
      ),
      apiFetch<{
        organizations?: Array<{ role: string; organization: { id: string } }>;
        message?: string;
      }>("/organizations"),
    ]);
    if (statusRes.status >= 400) {
      setError(statusRes.body.message ?? "Failed to load document status");
      delayRef.current = Math.min(delayRef.current * 2, 15_000);
      return false;
    }
    if (extractionRes.status >= 400 && extractionRes.status !== 403) {
      setExtractions([]);
    } else {
      setExtractions(extractionRes.body.extractions ?? []);
    }
    const membership = orgsRes.body.organizations?.find((row) => row.organization.id === orgId);
    const parsedRole = membership ? membershipRoleSchema.safeParse(membership.role) : null;
    setRole(parsedRole?.success ? parsedRole.data : null);
    setStatus(statusRes.body);
    setError(null);
    delayRef.current = 2000;
    return TERMINAL.has(String(statusRes.body.processingStatus));
  }, [orgId, documentId]);

  useEffect(() => {
    let cancelled = false;
    let timer: ReturnType<typeof setTimeout> | undefined;

    const tick = async () => {
      const done = await load();
      if (cancelled) return;
      setNow(Date.now());
      if (!done) {
        timer = setTimeout(() => void tick(), delayRef.current);
      }
    };
    void tick();
    return () => {
      cancelled = true;
      if (timer) clearTimeout(timer);
    };
  }, [load]);

  useEffect(() => {
    if (!submittingLineId) return;
    const onBeforeUnload = (event: BeforeUnloadEvent) => {
      event.preventDefault();
      event.returnValue = "";
    };
    window.addEventListener("beforeunload", onBeforeUnload);
    return () => window.removeEventListener("beforeunload", onBeforeUnload);
  }, [submittingLineId]);

  useEffect(() => {
    try {
      const line = new URLSearchParams(window.location.search).get("line");
      setFocusLineId(line);
    } catch {
      setFocusLineId(null);
    }
  }, [documentId]);

  async function onSubmitReview(input: ExtractionReviewSubmitInput) {
    if (!canWrite || submittingLineId) return;
    setSubmittingLineId(input.lineItemId);
    setError(null);
    setMessage(null);
    const result = await submitExtractionReview({ orgId, documentId }, input);
    if (!result.ok) {
      setError(result.message);
      setSubmittingLineId(null);
      return;
    }
    // Never paint CONFIRMED from client state — reload server extractions.
    setMessage(successMessageForReviewAction(input.action));
    // Keep the inventory on All figures so the settled row stays visible after reload.
    setPreferredFilter("all");
    try {
      await load();
    } finally {
      setSubmittingLineId(null);
    }
  }

  const statements = extractions.flatMap((extraction) => extraction.statements);
  const lines = useMemo(
    () =>
      extractions.flatMap((extraction) =>
        extraction.statements.flatMap((statement) => statement.lineItems),
      ),
    [extractions],
  );

  useEffect(() => {
    if (!focusLineId || lines.length === 0) return;
    const node = document.querySelector<HTMLElement>(
      `[data-line-id="${CSS.escape(focusLineId)}"]`,
    );
    node?.scrollIntoView({ behavior: "smooth", block: "center" });
  }, [focusLineId, lines.length]);

  const warnings = extractions.flatMap((e) => (Array.isArray(e.warnings) ? e.warnings : []));

  const elapsedLabel = `Elapsed ${Math.max(0, Math.round((now - startedAt) / 1000))}s`;
  const processingStatus = String(status?.processingStatus ?? "");
  const readyForDiagnostics = processingStatus === "READY";
  const needsReview = processingStatus === "REVIEW_REQUIRED";

  return (
    <div className="mx-auto max-w-6xl space-y-8" data-testid="document-detail">
      <DocumentReviewGuideBridge
        orgId={orgId}
        documentId={documentId}
        lines={lines}
        preferredFilter={activeFilter ?? preferredFilter}
        statementType={statements[0]?.statementType ?? null}
        focusedLineId={focusLineId}
      />
      <header className="space-y-3">
        <Link
          className="text-sm font-medium text-navy no-underline hover:text-emerald"
          href={`/organizations/${orgId}/documents`}
        >
          ← All documents
        </Link>
        <p className="brand-kicker">Opero X-Ray</p>
        <h1 className="mt-2 text-3xl text-navy">Document processing</h1>
        <p className="max-w-2xl text-sm text-text-secondary">
          Extracted figures retain source evidence. Corrections update statement units while
          preserving the original raw value. Processing continues if you leave this page.
        </p>
        <div className="flex flex-wrap gap-2">
          {status?.processingStatus ? (
            <Badge tone="info">{status.processingStatus}</Badge>
          ) : null}
          {status?.scanStatus ? <Badge tone="neutral">scan {status.scanStatus}</Badge> : null}
          {status?.extractionStatus ? (
            <Badge tone="neutral">extract {status.extractionStatus}</Badge>
          ) : null}
        </div>
      </header>

      {status?.progress ? (
        <ProcessingTimeline progress={status.progress} elapsedLabel={elapsedLabel} />
      ) : status ? (
        <Alert tone="info" title="Status">
          {String(status.processingStatus)} · scan {String(status.scanStatus)} · extract{" "}
          {String(status.extractionStatus)}
        </Alert>
      ) : null}

      <div className="flex flex-wrap gap-3">
        {needsReview ? (
          <a href="#extracted-figures" className={buttonClassName()}>
            Review extracted figures
          </a>
        ) : (
          <a href="#extracted-figures" className={buttonClassName({ variant: "secondary" })}>
            View extraction
          </a>
        )}
        {readyForDiagnostics ? (
          <Link className={buttonClassName()} href={`/organizations/${orgId}/readiness`}>
            Continue to diagnostics
          </Link>
        ) : needsReview ? (
          <Link
            className={buttonClassName({ variant: "secondary" })}
            href={`/organizations/${orgId}/readiness`}
          >
            Open readiness checklist
          </Link>
        ) : null}
      </div>

      {error ? (
        <Alert tone="error" title="Something went wrong">
          {error}
        </Alert>
      ) : null}
      {submittingLineId ? (
        <Alert tone="info" title="Saving">
          Persisting review to the server — do not close this page until finished.
        </Alert>
      ) : null}
      {message ? (
        <Alert tone="success" title="Saved">
          {message}
        </Alert>
      ) : null}
      {status?.failureMessage ? (
        <Alert tone="error" title="Processing failure">
          {status.failureMessage}
        </Alert>
      ) : null}

      {warnings.length > 0 ? (
        <section>
          <h2 className="text-lg font-semibold text-navy">Extraction notes</h2>
          <ul className="mt-2 list-disc space-y-1 pl-5 text-sm text-text-secondary">
            {warnings.slice(0, 12).map((warning) => (
              <li key={warning}>{warning}</li>
            ))}
          </ul>
        </section>
      ) : null}

      {statements.length > 0 ? (
        <section>
          <h2 className="text-lg font-semibold text-navy">Statement metadata</h2>
          <p className="mt-1 text-sm text-text-secondary">
            Period, currency and entity details feed{" "}
            <Link className="text-emerald underline" href={`/organizations/${orgId}/readiness`}>
              readiness
            </Link>
            . Corrections remain in review history.
          </p>
          <ul className="mt-3 space-y-4">
            {statements.map((statement) => (
              <StatementMetadataPanel
                key={statement.id}
                orgId={orgId}
                statementId={statement.id}
                statementType={statement.statementType}
                canWrite={canWrite}
              />
            ))}
          </ul>
        </section>
      ) : null}

      <ExtractionReviewBoard
        lines={lines}
        canWrite={canWrite}
        submittingLineId={submittingLineId}
        preferredFilter={preferredFilter}
        onFilterChange={setActiveFilter}
        onSubmitReview={onSubmitReview}
      />
    </div>
  );
}
