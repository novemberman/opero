"use client";

import { FormEvent, useCallback, useEffect, useState } from "react";
import { useParams } from "next/navigation";
import { Alert, Badge, Button, EmptyState, Input, Skeleton } from "../../../../components/ui";
import { apiFetch } from "../../../../lib/api";

type Entity = {
  id: string;
  name: string;
  currency: string;
  status: string;
};

export default function EntitiesPage() {
  const params = useParams<{ orgId: string }>();
  const orgId = params.orgId;
  const [entities, setEntities] = useState<Entity[]>([]);
  const [name, setName] = useState("");
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const reload = useCallback(async () => {
    setLoading(true);
    const { status, body } = await apiFetch<{ entities?: Entity[]; message?: string }>(
      `/organizations/${orgId}/os/entities`,
    );
    setLoading(false);
    if (status >= 400) {
      setError(typeof body.message === "string" ? body.message : "Unable to load entities");
      return;
    }
    setEntities(body.entities ?? []);
  }, [orgId]);

  useEffect(() => {
    void reload();
  }, [reload]);

  async function onCreate(event: FormEvent) {
    event.preventDefault();
    setBusy(true);
    setError(null);
    const { status, body } = await apiFetch<{ message?: string }>(
      `/organizations/${orgId}/os/entities`,
      { method: "POST", json: { name, currency: "NGN" } },
    );
    setBusy(false);
    if (status >= 400) {
      setError(typeof body.message === "string" ? body.message : "Unable to create entity");
      return;
    }
    setName("");
    await reload();
  }

  return (
    <div className="mx-auto max-w-4xl px-5 py-10 sm:px-8" data-testid="os-entities">
      <p className="brand-kicker">Opero OS</p>
      <h1 className="mt-2 text-3xl text-navy">Entities</h1>
      <p className="mt-2 max-w-2xl text-sm text-text-secondary">
        Lightweight operating entities under this organization. Same billing and RBAC — not a second
        tenant.
      </p>

      {error ? (
        <div className="mt-6">
          <Alert tone="error" title="Entities unavailable">
            {error}
          </Alert>
        </div>
      ) : null}

      <form className="mt-8 flex flex-wrap items-end gap-3" onSubmit={onCreate}>
        <div className="min-w-[220px] flex-1">
          <label className="text-sm text-muted" htmlFor="entity-name">
            Name
          </label>
          <Input
            id="entity-name"
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="e.g. HoldCo Nigeria"
            required
          />
        </div>
        <Button type="submit" loading={busy} disabled={!name.trim()}>
          Add entity
        </Button>
      </form>

      {loading ? <Skeleton className="mt-8 h-24 w-full" /> : null}

      {!loading && entities.length === 0 ? (
        <div className="mt-8">
          <EmptyState
            title="No entities yet"
            description="Create an operating entity to optionally tag documents and reports."
          />
        </div>
      ) : null}

      {!loading && entities.length > 0 ? (
        <ul className="mt-8 space-y-3">
          {entities.map((entity) => (
            <li
              key={entity.id}
              className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-line bg-white/70 px-4 py-3"
            >
              <div>
                <p className="font-medium text-ink">{entity.name}</p>
                <p className="text-sm text-muted">{entity.currency}</p>
              </div>
              <Badge tone="success">{entity.status}</Badge>
            </li>
          ))}
        </ul>
      ) : null}
    </div>
  );
}
