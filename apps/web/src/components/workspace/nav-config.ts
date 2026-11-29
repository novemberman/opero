import type { Permission } from "@opero/shared";

export type WorkspaceNavGroup = "os" | "xray" | "admin";

export type WorkspaceNavItem = {
  id: string;
  label: string;
  href: (orgId: string) => string;
  permission: Permission;
  group: WorkspaceNavGroup;
  match: (pathname: string, orgId: string) => boolean;
};

export const WORKSPACE_NAV_GROUPS: Array<{ id: WorkspaceNavGroup; label: string }> = [
  { id: "os", label: "Opero OS" },
  { id: "xray", label: "X-Ray" },
  { id: "admin", label: "Workspace" },
];

export const WORKSPACE_NAV: WorkspaceNavItem[] = [
  {
    id: "overview",
    label: "Command Center",
    href: (orgId) => `/organizations/${orgId}`,
    permission: "org:read",
    group: "os",
    match: (pathname, orgId) => pathname === `/organizations/${orgId}`,
  },
  {
    id: "approvals",
    label: "AI Approval Center",
    href: (orgId) => `/organizations/${orgId}/approvals`,
    permission: "xray:read",
    group: "os",
    match: (pathname, orgId) => pathname.startsWith(`/organizations/${orgId}/approvals`),
  },
  {
    id: "inbox",
    label: "Action Inbox",
    href: (orgId) => `/organizations/${orgId}/inbox`,
    permission: "org:read",
    group: "os",
    match: (pathname, orgId) => pathname.startsWith(`/organizations/${orgId}/inbox`),
  },
  {
    id: "entities",
    label: "Entities",
    href: (orgId) => `/organizations/${orgId}/entities`,
    permission: "org:read",
    group: "os",
    match: (pathname, orgId) => pathname.startsWith(`/organizations/${orgId}/entities`),
  },
  {
    id: "documents",
    label: "Documents",
    href: (orgId) => `/organizations/${orgId}/documents`,
    permission: "xray:read",
    group: "xray",
    match: (pathname, orgId) => pathname.startsWith(`/organizations/${orgId}/documents`),
  },
  {
    id: "diagnostics",
    label: "Diagnostics",
    href: (orgId) => `/organizations/${orgId}/diagnostics`,
    permission: "xray:read",
    group: "xray",
    match: (pathname, orgId) => pathname.startsWith(`/organizations/${orgId}/diagnostics`),
  },
  {
    id: "readiness",
    label: "Readiness",
    href: (orgId) => `/organizations/${orgId}/readiness`,
    permission: "xray:read",
    group: "xray",
    match: (pathname, orgId) => pathname.startsWith(`/organizations/${orgId}/readiness`),
  },
  {
    id: "reconciliations",
    label: "Reconciliations",
    href: (orgId) => `/organizations/${orgId}/reconciliations`,
    permission: "xray:read",
    group: "xray",
    match: (pathname, orgId) => pathname.startsWith(`/organizations/${orgId}/reconciliations`),
  },
  {
    id: "ai",
    label: "AI interpretation",
    href: (orgId) => `/organizations/${orgId}/ai`,
    permission: "xray:read",
    group: "xray",
    match: (pathname, orgId) => pathname.startsWith(`/organizations/${orgId}/ai`),
  },
  {
    id: "reports",
    label: "Reports",
    href: (orgId) => `/organizations/${orgId}/reports`,
    permission: "xray:read",
    group: "xray",
    match: (pathname, orgId) => pathname.startsWith(`/organizations/${orgId}/reports`),
  },
  {
    id: "billing",
    label: "Billing",
    href: (orgId) => `/organizations/${orgId}/billing`,
    permission: "billing:read",
    group: "admin",
    match: (pathname, orgId) => pathname.startsWith(`/organizations/${orgId}/billing`),
  },
  {
    id: "members",
    label: "Members",
    href: (orgId) => `/organizations/${orgId}/members`,
    permission: "org:read",
    group: "admin",
    match: (pathname, orgId) => pathname.startsWith(`/organizations/${orgId}/members`),
  },
  {
    id: "settings",
    label: "Settings",
    href: (orgId) => `/organizations/${orgId}/settings`,
    permission: "org:read",
    group: "admin",
    match: (pathname, orgId) => pathname.startsWith(`/organizations/${orgId}/settings`),
  },
];

export function breadcrumbsForPath(pathname: string, orgId: string, orgName: string) {
  const base = { label: orgName, href: `/organizations/${orgId}` };
  const item = WORKSPACE_NAV.find((nav) => nav.id !== "overview" && nav.match(pathname, orgId));
  if (!item) return [base];
  return [base, { label: item.label, href: item.href(orgId) }];
}
