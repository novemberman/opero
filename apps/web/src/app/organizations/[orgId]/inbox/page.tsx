"use client";

import Link from "next/link";
import { useParams } from "next/navigation";
import { useCallback, useEffect, useState } from "react";
import { Alert, Badge, Button, EmptyState, Skeleton } from "../../../../components/ui";
import { apiFetch } from "../../../../lib/api";

type InboxItem = {
  id: string;
  kind: string;
  status: string;
  title: string;
  href?: string | null;
  assignee?: { id: string; name: string; email: string } | null;
};

export default function InboxPage() {
  const params = useParams<{ orgId: string }>();
  const orgId = params.orgId;
  const [items, setItems] = useState<InboxItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const reload = useCallback(async () => {
    setLoading(true);
    const { status, body } = await apiFetch<{ items?: InboxItem[]; message?: string }>(
      `/organizations/${orgId}/os/inbox`,
    );
    setLoading(false);
    if (status >= 400) {
      setError(typeof body.message === "string" ? body.message : "Unable to load inbox");
      return;
    }
    setItems(body.items ?? []);
  }, [orgId]);

  useEffect(() => {
    void reload();
  }, [reload]);

  async function sync() {
    setBusy(true);
    setError(null);
    const { status, body } = await apiFetch<{ message?: string }>(
      `/organizations/${orgId}/os/inbox/sync`,
      { method: "POST", json: {} },
    );
    setBusy(false);
    if (status >= 400) {
      setError(typeof body.message === "string" ? body.message : "Sync failed");
      return;
    }
    await reload();
  }

  async function complete(itemId: string) {
    setBusy(true);
    await apiFetch(`/organizations/${orgId}/os/inbox/${itemId}/complete`, {
      method: "POST",
      json: {},
    });
    setBusy(false);
    await reload();
  }

  return (
    <div className="mx-auto max-w-4xl px-5 py-10 sm:px-8" data-testid="os-inbox">
      <p className="brand-kicker">Opero OS</p>
      <div className="mt-2 flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-3xl text-navy">Action Inbox</h1>
          <p className="mt-2 max-w-2xl text-sm text-text-secondary">
            Unified work queue from reports, AI review, and workspace signals.
          </p>
        </div>
        <Button type="button" loading={busy} onClick={() => void sync()}>
          Sync from workspace
        </Button>
      </div>

      {error ? (
        <div className="mt-6">
          <Alert tone="error" title="Inbox unavailable">
            {error}
          </Alert>
        </div>
      ) : null}

      {loading ? <Skeleton className="mt-8 h-28 w-full" /> : null}

      {!loading && items.length === 0 ? (
        <div className="mt-8">
          <EmptyState
            title="Inbox empty"
            description="Sync from workspace to pull pending approvals and reviews."
          />
        </div>
      ) : null}

      {!loading && items.length > 0 ? (
        <ul className="mt-8 space-y-3">
          {items.map((item) => (
            <li
              key={item.id}
              className="rounded-2xl border border-line bg-white/70 px-4 py-3"
              data-testid={`inbox-item-${item.id}`}
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <p className="font-medium text-ink">{item.title}</p>
                <Badge tone="info">{item.kind}</Badge>
              </div>
              <p className="mt-1 text-sm text-muted">Status: {item.status}</p>
              <div className="mt-3 flex flex-wrap gap-3">
                {item.href ? (
                  <Link className="text-sm text-pine no-underline" href={item.href}>
                    Open
                  </Link>
                ) : null}
                <Button
                  type="button"
                  size="sm"
                  variant="secondary"
                  disabled={busy}
                  onClick={() => void complete(item.id)}
                >
                  Mark done
                </Button>
              </div>
            </li>
          ))}
        </ul>
      ) : null}
    </div>
  );
}
