"use client";

import Link from "next/link";
import { FormEvent, useEffect, useState } from "react";
import { useParams } from "next/navigation";
import type { ChangeEvent } from "react";
import { Alert, Badge, Button, EmptyState, Input, Select, Skeleton } from "../../../../components/ui";
import { apiFetch } from "../../../../lib/api";

type Member = {
  id: string;
  role: string;
  user: { id: string; email: string; name: string };
};

type OsStatus = {
  hasActiveOs: boolean;
  seats: {
    limit: number | null;
    used: number;
    members: number;
    pendingInvites: number;
    remaining: number | null;
  };
  subscription: { planCode: string; planName: string } | null;
};

export default function OrganizationMembersPage() {
  const params = useParams<{ orgId: string }>();
  const orgId = params.orgId;
  const [members, setMembers] = useState<Member[] | null>(null);
  const [os, setOs] = useState<OsStatus | null>(null);
  const [email, setEmail] = useState("");
  const [role, setRole] = useState("ANALYST");
  const [error, setError] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);
  const [inviting, setInviting] = useState(false);

  async function loadMembers() {
    const [membersRes, osRes] = await Promise.all([
      apiFetch<{ members?: Member[]; message?: string }>(`/organizations/${orgId}/members`),
      apiFetch<{ status?: OsStatus; message?: string }>(`/organizations/${orgId}/os/status`),
    ]);
    if (membersRes.status >= 400) {
      setError(membersRes.body.message ?? "Unable to load members");
      setMembers([]);
      return;
    }
    setError(null);
    setMembers(membersRes.body.members ?? []);
    if (osRes.status < 400) setOs(osRes.body.status ?? null);
  }

  useEffect(() => {
    // Client fetch against the Nest API (cookie session on API origin).
    // eslint-disable-next-line react-hooks/set-state-in-effect -- mount fetch
    void loadMembers();
    // eslint-disable-next-line react-hooks/exhaustive-deps -- reload when org changes
  }, [orgId]);

  const atSeatCap =
    os?.hasActiveOs === true &&
    os.seats.limit != null &&
    (os.seats.remaining ?? 0) <= 0;
  const inviteBlocked = !os?.hasActiveOs || atSeatCap;

  async function invite(event: FormEvent) {
    event.preventDefault();
    setError(null);
    setMessage(null);
    setInviting(true);
    const { status, body } = await apiFetch<{ message?: string; code?: string }>(
      `/organizations/${orgId}/invitations`,
      {
        method: "POST",
        json: { email, role },
      },
    );
    setInviting(false);
    if (status >= 400) {
      setError(typeof body.message === "string" ? body.message : "Invite failed");
      return;
    }
    setMessage("Invitation queued. The recipient must accept before joining this organization.");
    setEmail("");
    await loadMembers();
  }

  async function changeRole(userId: string, nextRole: string) {
    setError(null);
    const { status, body } = await apiFetch<{ message?: string }>(
      `/organizations/${orgId}/members/${userId}`,
      {
        method: "PATCH",
        json: { role: nextRole },
      },
    );
    if (status >= 400) {
      setError(typeof body.message === "string" ? body.message : "Role change failed");
      return;
    }
    await loadMembers();
  }

  return (
    <div className="mx-auto max-w-6xl px-5 py-12 sm:px-8">
      <h1 className="text-3xl text-ink">Members</h1>
      <p className="mt-2 text-sm text-muted">
        Seat capacity comes from your Opero OS plan. Roles control who can review statements,
        approve reports, and manage billing.
      </p>

      {os ? (
        <div
          className="mt-6 flex flex-wrap items-center gap-3 rounded-2xl border border-line bg-white/70 px-4 py-3"
          data-testid="members-seat-usage"
        >
          <Badge tone={os.hasActiveOs ? "emerald" : "warning"}>
            {os.hasActiveOs ? os.subscription?.planCode ?? "OS" : "No OS"}
          </Badge>
          <p className="text-sm text-ink">
            Seats {os.seats.used}/{os.seats.limit ?? "—"}
            <span className="text-muted">
              {" "}
              · {os.seats.members} members · {os.seats.pendingInvites} pending
            </span>
          </p>
          {!os.hasActiveOs || atSeatCap ? (
            <Link href={`/organizations/${orgId}/billing`} className="text-sm text-pine no-underline">
              {os.hasActiveOs ? "Upgrade plan" : "Subscribe to Opero OS"}
            </Link>
          ) : null}
        </div>
      ) : null}

      {error ? (
        <div className="mt-4">
          <Alert tone="error" title="Members action failed">
            {error}
          </Alert>
        </div>
      ) : null}
      {message ? (
        <div className="mt-4">
          <Alert tone="success" title="Invitation sent">
            {message}
          </Alert>
        </div>
      ) : null}

      {members === null ? (
        <div className="mt-8 space-y-3" data-testid="members-loading">
          <Skeleton className="h-20 w-full" />
          <Skeleton className="h-20 w-full" />
        </div>
      ) : null}

      {members && members.length === 0 ? (
        <div className="mt-8">
          <EmptyState
            title="No members loaded"
            description="Retry or confirm you still have access to this organization."
          />
        </div>
      ) : null}

      {members && members.length > 0 ? (
        <ul className="mt-8 space-y-3" data-testid="members-list">
          {members.map((member) => (
            <li key={member.id} className="rounded-2xl border border-line bg-white/60 p-5">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <p className="text-ink">{member.user.name}</p>
                  <p className="text-sm text-muted">{member.user.email}</p>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  <Badge tone="neutral">{member.role}</Badge>
                  <Select
                    aria-label={`Role for ${member.user.name}`}
                    value={member.role}
                    onChange={(e: ChangeEvent<HTMLSelectElement>) =>
                      void changeRole(member.user.id, e.target.value)
                    }
                  >
                    {["OWNER", "ADMIN", "ANALYST", "VIEWER"].map((value) => (
                      <option key={value} value={value}>
                        {value}
                      </option>
                    ))}
                  </Select>
                </div>
              </div>
            </li>
          ))}
        </ul>
      ) : null}

      <form className="mt-10 max-w-md space-y-3" onSubmit={invite} data-testid="members-invite">
        <h2 className="text-2xl text-ink">Invite member</h2>
        {inviteBlocked ? (
          <Alert tone="warning" title={os?.hasActiveOs ? "Seat limit reached" : "Opero OS required"}>
            {os?.hasActiveOs
              ? "Your plan has no remaining seats. Upgrade Opero OS or revoke a pending invite."
              : "Subscribe to Opero OS before inviting teammates."}
          </Alert>
        ) : null}
        <Input
          type="email"
          placeholder="Email"
          value={email}
          onChange={(e: ChangeEvent<HTMLInputElement>) => setEmail(e.target.value)}
          required
          disabled={inviteBlocked}
        />
        <Select
          value={role}
          onChange={(e: ChangeEvent<HTMLSelectElement>) => setRole(e.target.value)}
          aria-label="Invite role"
          disabled={inviteBlocked}
        >
          {["ADMIN", "ANALYST", "VIEWER"].map((value) => (
            <option key={value} value={value}>
              {value}
            </option>
          ))}
        </Select>
        <Button type="submit" loading={inviting} disabled={inviting || inviteBlocked}>
          {inviting ? "Sending…" : "Send invitation"}
        </Button>
      </form>
    </div>
  );
}
