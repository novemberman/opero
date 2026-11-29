"use client";

import { membershipRoleSchema, roleHasPermission, type MembershipRole } from "@opero/shared";
import Link from "next/link";
import { useParams } from "next/navigation";
import { useCallback, useEffect, useMemo, useState } from "react";
import { apiFetch } from "../../../lib/api";
import { Alert, Badge, Button, Card, EmptyState, Skeleton, buttonClassName } from "../../../components/ui";

type DocumentRow = {
  id: string;
  originalFilename: string;
  processingStatus: string;
};

type DiagnosticRun = {
  id: string;
  status: string;
  periodLabel: string | null;
  score?: { status: string; overallScore: number | null } | null;
};

type ReportRow = {
  id: string;
  title: string;
  status: string;
};

type OrgInfo = { name: string; slug: string };

type OsStatus = {
  hasActiveOs: boolean;
  subscription: {
    id: string;
    status: string;
    planCode: string;
    planName: string;
    currentPeriodEnd: string | null;
    cancelAtPeriodEnd: boolean;
  } | null;
  seats: {
    limit: number | null;
    used: number;
    members: number;
    pendingInvites: number;
    remaining: number | null;
  };
  monitoring: {
    dailyLimit: number | null;
    pulsesUsedToday: number;
    remainingToday: number | null;
    latest: {
      tone: string;
      headline: string;
      documentsNeedingReview: number;
      readinessStatus: string | null;
      latestOverallScore: number | null;
      generatedAt: string;
    } | null;
  };
  xray: {
    canGenerateReport: boolean;
    canAccessFullReport: boolean;
    canDownloadPdf: boolean;
  };
};

function pulseTone(
  tone: string | undefined,
): "neutral" | "success" | "warning" | "error" | "info" | "emerald" {
  if (tone === "healthy") return "success";
  if (tone === "attention") return "warning";
  if (tone === "critical") return "error";
  return "neutral";
}

export default function OrganizationDashboardPage() {
  const params = useParams<{ orgId: string }>();
  const orgId = params.orgId;

  const [org, setOrg] = useState<OrgInfo | null>(null);
  const [role, setRole] = useState<MembershipRole | null>(null);
  const [os, setOs] = useState<OsStatus | null>(null);
  const [documents, setDocuments] = useState<DocumentRow[]>([]);
  const [runs, setRuns] = useState<DiagnosticRun[]>([]);
  const [reports, setReports] = useState<ReportRow[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [pulseBusy, setPulseBusy] = useState(false);
  const [subscribeBusy, setSubscribeBusy] = useState<"OS_STARTER" | "OS_GROWTH" | null>(null);

  const canWrite = role ? roleHasPermission(role, "xray:write") : false;
  const canUpdateOrg = role ? roleHasPermission(role, "org:update") : false;
  const canManageBilling = role ? roleHasPermission(role, "billing:manage") : false;

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [orgRes, orgsRes, osRes, docsRes, runsRes, reportsRes] = await Promise.all([
        apiFetch<{ organization?: OrgInfo; message?: string }>(`/organizations/${orgId}`),
        apiFetch<{
          organizations?: Array<{ role: string; organization: { id: string } }>;
        }>("/organizations"),
        apiFetch<{ status?: OsStatus; message?: string }>(`/organizations/${orgId}/os/status`),
        apiFetch<{ documents?: DocumentRow[]; message?: string }>(
          `/organizations/${orgId}/documents`,
        ),
        apiFetch<{ runs?: DiagnosticRun[]; message?: string }>(
          `/organizations/${orgId}/diagnostics`,
        ),
        apiFetch<{ reports?: ReportRow[]; message?: string }>(`/organizations/${orgId}/reports`),
      ]);

      if (orgRes.status >= 400) {
        setError(orgRes.body.message ?? "Unable to load organization");
        setLoading(false);
        return;
      }

      setOrg(orgRes.body.organization ?? null);
      const membership = orgsRes.body.organizations?.find((row) => row.organization.id === orgId);
      const parsed = membership ? membershipRoleSchema.safeParse(membership.role) : null;
      setRole(parsed?.success ? parsed.data : null);

      if (osRes.status < 400) setOs(osRes.body.status ?? null);
      if (docsRes.status < 400) setDocuments(docsRes.body.documents ?? []);
      if (runsRes.status < 400) setRuns(runsRes.body.runs ?? []);
      if (reportsRes.status < 400) setReports(reportsRes.body.reports ?? []);

      if (osRes.status >= 400) {
        setError("Opero OS status could not be loaded. Available workspace data is shown below.");
      }
    } catch {
      setError("Unable to reach Opero. Check your connection and try again.");
    } finally {
      setLoading(false);
    }
  }, [orgId]);

  useEffect(() => {
    void load();
  }, [load]);

  const reviewDocs = useMemo(
    () =>
      documents.filter((doc) =>
        ["REVIEW_REQUIRED", "FAILED"].includes(doc.processingStatus.toUpperCase()),
      ),
    [documents],
  );

  const latestRun = runs[0] ?? null;
  const publishedCount = reports.filter((r) => r.status === "PUBLISHED").length;

  async function runPulse() {
    setPulseBusy(true);
    setError(null);
    const { status, body } = await apiFetch<{ message?: string }>(
      `/organizations/${orgId}/os/monitoring/pulse`,
      { method: "POST", json: {} },
    );
    setPulseBusy(false);
    if (status >= 400) {
      setError(typeof body.message === "string" ? body.message : "Monitoring pulse failed");
      return;
    }
    await load();
  }

  async function startOsCheckout(planCode: "OS_STARTER" | "OS_GROWTH") {
    setSubscribeBusy(planCode);
    setError(null);
    const idempotencyKey =
      typeof crypto !== "undefined" && "randomUUID" in crypto
        ? crypto.randomUUID()
        : `os-${Date.now()}`;
    const { status, body } = await apiFetch<{
      checkout?: { checkoutUrl?: string };
      message?: string;
    }>(`/organizations/${orgId}/billing/checkout/subscription`, {
      method: "POST",
      json: {
        planCode,
        purpose: "SUBSCRIPTION_START",
        idempotencyKey,
        redirectUrl: `${window.location.origin}/organizations/${orgId}/billing`,
      },
    });
    setSubscribeBusy(null);
    if (status >= 400) {
      setError(typeof body.message === "string" ? body.message : "Unable to start OS checkout");
      return;
    }
    if (body.checkout?.checkoutUrl) {
      window.location.assign(body.checkout.checkoutUrl);
      return;
    }
    setError("Checkout URL missing from response");
  }

  if (loading) {
    return (
      <div className="space-y-6" data-testid="dashboard-loading">
        <Skeleton className="h-10 w-72" />
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
          <Skeleton className="h-28" />
          <Skeleton className="h-28" />
          <Skeleton className="h-28" />
          <Skeleton className="h-28" />
        </div>
        <Skeleton className="h-48" />
      </div>
    );
  }

  return (
    <div className="space-y-8" data-testid="os-command-center">
      <header className="flex flex-wrap items-start justify-between gap-4">
        <div className="min-w-0">
          <p className="brand-kicker">Opero OS</p>
          <h1 className="mt-2 text-3xl text-navy sm:text-4xl">Command Center</h1>
          <p className="mt-2 text-sm text-text-secondary">
            {org?.name ?? "Organization"}
            {org?.slug ? ` · ${org.slug}` : ""}
            {role ? ` · ${role}` : ""}
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          {canWrite ? (
            <Link href={`/organizations/${orgId}/documents`} className={buttonClassName()}>
              Open X-Ray
            </Link>
          ) : null}
          <Link
            href={`/organizations/${orgId}/billing`}
            className={buttonClassName({ variant: "secondary" })}
          >
            Billing
          </Link>
        </div>
      </header>

      {error ? (
        <Alert tone="warning" title="Command Center notice">
          {error}
        </Alert>
      ) : null}

      {!os?.hasActiveOs ? (
        <section
          className="rounded-2xl border border-gold/40 bg-navy px-5 py-6 text-text-inverse"
          data-testid="os-subscribe-cta"
        >
          <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-gold">
            Subscription required
          </p>
          <h2 className="mt-2 font-display text-2xl">Activate Opero OS for this workspace</h2>
          <p className="mt-2 max-w-2xl text-sm leading-relaxed text-white/70">
            Opero OS is the long-term operating subscription: seats, monitoring pulse, and org-wide
            X-Ray reporting. X-Ray Pro remains available as a one-time report unlock.
          </p>
          {canManageBilling ? (
            <div className="mt-5 flex flex-wrap gap-3">
              <Button
                type="button"
                loading={subscribeBusy === "OS_STARTER"}
                disabled={Boolean(subscribeBusy)}
                onClick={() => void startOsCheckout("OS_STARTER")}
              >
                Subscribe Starter
              </Button>
              <Button
                type="button"
                variant="secondary"
                loading={subscribeBusy === "OS_GROWTH"}
                disabled={Boolean(subscribeBusy)}
                onClick={() => void startOsCheckout("OS_GROWTH")}
              >
                Subscribe Growth
              </Button>
            </div>
          ) : (
            <p className="mt-4 text-sm text-white/65">Ask an Owner or Admin to subscribe.</p>
          )}
        </section>
      ) : null}

      <section aria-labelledby="os-status-heading">
        <h2 id="os-status-heading" className="text-lg font-semibold text-navy">
          Operating status
        </h2>
        <div className="mt-4 grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
          <Card className="!p-4" data-testid="os-plan-card">
            <p className="text-[11px] font-semibold uppercase tracking-[0.12em] text-text-secondary">
              Plan
            </p>
            {os?.subscription ? (
              <>
                <p className="mt-2 font-medium text-navy">{os.subscription.planName}</p>
                <div className="mt-2 flex flex-wrap gap-2">
                  <Badge tone="emerald">{os.subscription.planCode}</Badge>
                  <Badge tone="info">{os.subscription.status}</Badge>
                </div>
                <p className="mt-2 text-xs text-text-secondary">
                  {os.subscription.currentPeriodEnd
                    ? `Period ends ${new Date(os.subscription.currentPeriodEnd).toLocaleDateString()}`
                    : "Period end not recorded"}
                  {os.subscription.cancelAtPeriodEnd ? " · cancel scheduled" : ""}
                </p>
              </>
            ) : (
              <p className="mt-2 text-sm text-text-secondary">No active Opero OS subscription.</p>
            )}
          </Card>

          <Card className="!p-4" data-testid="os-seats-card">
            <p className="text-[11px] font-semibold uppercase tracking-[0.12em] text-text-secondary">
              Seats
            </p>
            <p className="mt-2 font-display text-3xl text-navy">
              {os?.seats.used ?? 0}
              <span className="text-lg text-text-secondary">
                /{os?.seats.limit ?? "—"}
              </span>
            </p>
            <p className="mt-1 text-xs text-text-secondary">
              {os?.seats.members ?? 0} members · {os?.seats.pendingInvites ?? 0} pending invites
            </p>
            <Link
              href={`/organizations/${orgId}/members`}
              className="mt-3 inline-block text-sm text-pine no-underline"
            >
              Manage members
            </Link>
          </Card>

          <Card className="!p-4" data-testid="os-monitoring-card">
            <p className="text-[11px] font-semibold uppercase tracking-[0.12em] text-text-secondary">
              Monitoring pulse
            </p>
            {os?.monitoring.latest ? (
              <>
                <div className="mt-2">
                  <Badge tone={pulseTone(os.monitoring.latest.tone)}>
                    {os.monitoring.latest.tone}
                  </Badge>
                </div>
                <p className="mt-2 text-sm text-navy">{os.monitoring.latest.headline}</p>
                <p className="mt-1 text-xs text-text-secondary">
                  {os.monitoring.pulsesUsedToday}/{os.monitoring.dailyLimit ?? "—"} pulses today
                </p>
              </>
            ) : (
              <p className="mt-2 text-sm text-text-secondary">No pulse recorded yet.</p>
            )}
            {canUpdateOrg && os?.hasActiveOs ? (
              <Button
                type="button"
                className="mt-3"
                variant="secondary"
                loading={pulseBusy}
                disabled={pulseBusy || (os.monitoring.remainingToday ?? 0) <= 0}
                onClick={() => void runPulse()}
              >
                Run pulse
              </Button>
            ) : null}
          </Card>

          <Card className="!p-4" data-testid="os-xray-access-card">
            <p className="text-[11px] font-semibold uppercase tracking-[0.12em] text-text-secondary">
              X-Ray access
            </p>
            <ul className="mt-3 space-y-1.5 text-sm text-text-secondary">
              <li>Generate PDF: {os?.xray.canGenerateReport ? "yes" : "no"}</li>
              <li>Full report: {os?.xray.canAccessFullReport ? "yes" : "no"}</li>
              <li>Download PDF: {os?.xray.canDownloadPdf ? "yes" : "no"}</li>
            </ul>
          </Card>
        </div>
      </section>

      <section aria-labelledby="xray-module-heading">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div>
            <h2 id="xray-module-heading" className="text-lg font-semibold text-navy">
              X-Ray module
            </h2>
            <p className="mt-1 text-sm text-text-secondary">
              Diagnostics and reports live inside Opero OS.
            </p>
          </div>
          <Link
            href={`/organizations/${orgId}/documents`}
            className="text-sm text-pine no-underline"
          >
            Open documents
          </Link>
        </div>

        {documents.length === 0 && runs.length === 0 && reports.length === 0 ? (
          <div className="mt-4" data-testid="dashboard-empty">
            <EmptyState
              title="No X-Ray activity yet"
              description="Upload a statement to begin extraction, review and diagnostics."
              action={
                canWrite ? (
                  <Link href={`/organizations/${orgId}/documents`} className={buttonClassName()}>
                    Upload your first document
                  </Link>
                ) : undefined
              }
            />
          </div>
        ) : (
          <div className="mt-4 grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
            <Card className="!p-4">
              <p className="text-[11px] font-semibold uppercase tracking-[0.12em] text-text-secondary">
                Needs review
              </p>
              <p className="mt-2 font-display text-3xl text-navy">{reviewDocs.length}</p>
              {reviewDocs[0] ? (
                <Link
                  href={`/organizations/${orgId}/documents/${reviewDocs[0].id}`}
                  className="mt-2 inline-block text-sm text-pine no-underline"
                >
                  Open first document
                </Link>
              ) : null}
            </Card>
            <Card className="!p-4">
              <p className="text-[11px] font-semibold uppercase tracking-[0.12em] text-text-secondary">
                Latest diagnostic
              </p>
              {latestRun ? (
                <>
                  <p className="mt-2 font-medium text-navy">
                    {latestRun.periodLabel ?? latestRun.status}
                  </p>
                  <Link
                    href={`/organizations/${orgId}/diagnostics/${latestRun.id}`}
                    className="mt-2 inline-block text-sm text-pine no-underline"
                  >
                    View run
                  </Link>
                </>
              ) : (
                <p className="mt-2 text-sm text-text-secondary">None yet</p>
              )}
            </Card>
            <Card className="!p-4">
              <p className="text-[11px] font-semibold uppercase tracking-[0.12em] text-text-secondary">
                Health score
              </p>
              <p className="mt-2 font-display text-3xl text-navy">
                {latestRun?.score?.overallScore ?? "—"}
              </p>
              <p className="mt-1 text-xs text-text-secondary">
                {latestRun?.score?.status ?? "No score"}
              </p>
            </Card>
            <Card className="!p-4">
              <p className="text-[11px] font-semibold uppercase tracking-[0.12em] text-text-secondary">
                Published reports
              </p>
              <p className="mt-2 font-display text-3xl text-navy">{publishedCount}</p>
              <Link
                href={`/organizations/${orgId}/reports`}
                className="mt-2 inline-block text-sm text-pine no-underline"
              >
                View reports
              </Link>
            </Card>
          </div>
        )}
      </section>
    </div>
  );
}
