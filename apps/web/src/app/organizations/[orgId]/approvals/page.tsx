"use client";

import Link from "next/link";
import { useParams } from "next/navigation";
import { useCallback, useEffect, useState } from "react";
import { Alert, Badge, Button, EmptyState, Skeleton } from "../../../../components/ui";
import { apiFetch } from "../../../../lib/api";

type ReportItem = {
  type: "report";
  id: string;
  title: string;
  status: string;
  href: string;
};

type AiItem = {
  type: "ai_interpretation";
  id: string;
  runId: string;
  versionNumber: number;
  reviewStatus: string;
  unsupportedClaimCount: number;
  href: string;
};

export default function ApprovalsPage() {
  const params = useParams<{ orgId: string }>();
  const orgId = params.orgId;
  const [reports, setReports] = useState<ReportItem[]>([]);
  const [aiItems, setAiItems] = useState<AiItem[]>([]);
  const [pendingCount, setPendingCount] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);

  const reload = useCallback(async () => {
    setLoading(true);
    setError(null);
    const { status, body } = await apiFetch<{
      pendingCount?: number;
      reports?: ReportItem[];
      aiInterpretations?: AiItem[];
      message?: string;
    }>(`/organizations/${orgId}/os/approvals`);
    setLoading(false);
    if (status >= 400) {
      setError(typeof body.message === "string" ? body.message : "Unable to load approvals");
      return;
    }
    setPendingCount(body.pendingCount ?? 0);
    setReports(body.reports ?? []);
    setAiItems(body.aiInterpretations ?? []);
  }, [orgId]);

  useEffect(() => {
    void reload();
  }, [reload]);

  async function reviewAi(versionId: string, decision: "ACCEPTED" | "REJECTED") {
    setBusyId(versionId);
    const { status, body } = await apiFetch<{ message?: string }>(
      `/organizations/${orgId}/os/approvals/ai/${versionId}/review`,
      { method: "POST", json: { decision } },
    );
    setBusyId(null);
    if (status >= 400) {
      setError(typeof body.message === "string" ? body.message : "Review failed");
      return;
    }
    await reload();
  }

  return (
    <div className="mx-auto max-w-4xl px-5 py-10 sm:px-8" data-testid="os-approvals">
      <p className="brand-kicker">Opero OS</p>
      <h1 className="mt-2 text-3xl text-navy">AI Approval Center</h1>
      <p className="mt-2 max-w-2xl text-sm text-text-secondary">
        Review AI interpretations and reports awaiting human approve / publish. Critical grounding
        still blocks report publish.
      </p>

      {error ? (
        <div className="mt-6">
          <Alert tone="error" title="Approvals unavailable">
            {error}
          </Alert>
        </div>
      ) : null}

      {loading ? (
        <div className="mt-8 space-y-3">
          <Skeleton className="h-24 w-full" />
          <Skeleton className="h-24 w-full" />
        </div>
      ) : null}

      {!loading && pendingCount === 0 ? (
        <div className="mt-8">
          <EmptyState
            title="Nothing pending"
            description="Reports and AI interpretations needing review will appear here."
          />
        </div>
      ) : null}

      {!loading && aiItems.length > 0 ? (
        <section className="mt-8">
          <h2 className="text-xl text-ink">AI interpretations</h2>
          <ul className="mt-4 space-y-3">
            {aiItems.map((item) => (
              <li
                key={item.id}
                className="rounded-2xl border border-line bg-white/70 px-4 py-3"
                data-testid={`approval-ai-${item.id}`}
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <p className="font-medium text-ink">Interpretation v{item.versionNumber}</p>
                    <p className="text-sm text-muted">
                      Unsupported claims: {item.unsupportedClaimCount}
                    </p>
                  </div>
                  <Badge tone="warning">{item.reviewStatus}</Badge>
                </div>
                <div className="mt-3 flex flex-wrap gap-2">
                  <Link className="text-sm text-pine no-underline" href={item.href}>
                    Open
                  </Link>
                  <Button
                    type="button"
                    size="sm"
                    loading={busyId === item.id}
                    disabled={Boolean(busyId)}
                    onClick={() => void reviewAi(item.id, "ACCEPTED")}
                  >
                    Accept
                  </Button>
                  <Button
                    type="button"
                    size="sm"
                    variant="secondary"
                    loading={busyId === item.id}
                    disabled={Boolean(busyId)}
                    onClick={() => void reviewAi(item.id, "REJECTED")}
                  >
                    Reject
                  </Button>
                </div>
              </li>
            ))}
          </ul>
        </section>
      ) : null}

      {!loading && reports.length > 0 ? (
        <section className="mt-10">
          <h2 className="text-xl text-ink">Reports</h2>
          <ul className="mt-4 space-y-3">
            {reports.map((item) => (
              <li
                key={item.id}
                className="rounded-2xl border border-line bg-white/70 px-4 py-3"
                data-testid={`approval-report-${item.id}`}
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <p className="font-medium text-ink">{item.title}</p>
                  <Badge tone="info">{item.status}</Badge>
                </div>
                <Link className="mt-2 inline-block text-sm text-pine no-underline" href={item.href}>
                  Open report workflow
                </Link>
              </li>
            ))}
          </ul>
        </section>
      ) : null}
    </div>
  );
}
