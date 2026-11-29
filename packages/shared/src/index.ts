import { z } from "zod";

export {
  assignableMembershipRoleSchema,
  assignableMembershipRoles,
  membershipRoleSchema,
  membershipRoles,
  type AssignableMembershipRole,
  type MembershipRole,
} from "./roles";

export {
  permissions,
  roleHasEveryPermission,
  roleHasPermission,
  rolePermissions,
  type Permission,
} from "./permissions";

export {
  FREE_TIER_ENTITLEMENTS,
  XRAY_PRO_ENTITLEMENTS,
  OS_ACTIVE_SUBSCRIPTION_STATUSES,
  OS_PRODUCT_CODES,
  entitlementCodes,
  isEntitlementCode,
  isOsActiveSubscriptionStatus,
  isOsProductCode,
  type EntitlementCode,
  type OsActiveSubscriptionStatus,
  type OsProductCode,
} from "./entitlements";

export {
  OS_QUEUE,
  OS_MONITORING_PULSE_JOB,
  buildOsMonitoringPulseSnapshot,
  type OsMonitoringPulsePayload,
  type OsMonitoringPulseSnapshot,
  type OsPulseInputFacts,
  type OsStatusResponse,
} from "./os";

export {
  PROCESSING_STAGES,
  PROCESSING_STAGE_LABELS,
  buildProcessingProgress,
  type DocumentProcessingProgress,
  type ProcessingStageId,
  type ProcessingStageSnapshot,
  type StageStatus,
} from "./processing-progress";

export const healthServiceSchema = z.enum(["web", "api", "worker"]);

export type HealthServiceName = z.infer<typeof healthServiceSchema>;

export const healthResponseSchema = z
  .object({
    status: z.literal("ok"),
    service: healthServiceSchema,
    timestamp: z.iso.datetime(),
    version: z.string().min(1).optional(),
  })
  .strict();

export type HealthResponse = z.infer<typeof healthResponseSchema>;

export function createHealthResponse(
  service: HealthServiceName,
  now: Date = new Date(),
  version?: string,
): HealthResponse {
  return healthResponseSchema.parse({
    status: "ok",
    service,
    timestamp: now.toISOString(),
    ...(version ? { version } : {}),
  });
}

export const readinessStatusSchema = z.enum(["ready", "not_ready"]);

export const readinessResponseSchema = z
  .object({
    status: readinessStatusSchema,
    service: healthServiceSchema,
    timestamp: z.iso.datetime(),
    version: z.string().min(1).optional(),
    checks: z.record(z.string(), z.enum(["ok", "fail", "skip"])),
  })
  .strict();

export type ReadinessResponse = z.infer<typeof readinessResponseSchema>;

export const registerBodySchema = z
  .object({
    email: z.email().max(320),
    name: z.string().trim().min(1).max(120),
    password: z.string().min(12).max(200),
    /** Optional pilot bootstrap code when PILOT_INVITE_CODE is configured on the API. */
    inviteCode: z.string().trim().min(1).max(128).optional(),
  })
  .strict();

export type RegisterBody = z.infer<typeof registerBodySchema>;

export const loginBodySchema = z
  .object({
    email: z.email().max(320),
    password: z.string().min(1).max(200),
  })
  .strict();

export type LoginBody = z.infer<typeof loginBodySchema>;

export const verifyEmailBodySchema = z
  .object({
    token: z.string().min(1).max(500),
  })
  .strict();

export const forgotPasswordBodySchema = z
  .object({
    email: z.email().max(320),
  })
  .strict();

export const resetPasswordBodySchema = z
  .object({
    token: z.string().min(1).max(500),
    password: z.string().min(12).max(200),
  })
  .strict();

export const createOrganizationBodySchema = z
  .object({
    name: z.string().trim().min(1).max(120),
    slug: z
      .string()
      .trim()
      .min(2)
      .max(64)
      .regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/, "Slug must be lowercase letters, numbers, and hyphens"),
  })
  .strict();

export type CreateOrganizationBody = z.infer<typeof createOrganizationBodySchema>;

export const updateOrganizationBodySchema = z
  .object({
    name: z.string().trim().min(1).max(120),
  })
  .strict();

export const inviteMemberBodySchema = z
  .object({
    email: z.email().max(320),
    role: z.enum(["ADMIN", "ANALYST", "VIEWER"]),
  })
  .strict();

export const changeMemberRoleBodySchema = z
  .object({
    role: z.enum(["OWNER", "ADMIN", "ANALYST", "VIEWER"]),
  })
  .strict();

export const acceptInvitationBodySchema = z
  .object({
    token: z.string().min(1).max(500),
    name: z.string().trim().min(1).max(120).optional(),
    password: z.string().min(12).max(200).optional(),
  })
  .strict();

/** Ops-issued pilot bootstrap invitation (creates user + organization). */
export const createPilotBootstrapInvitationBodySchema = z
  .object({
    email: z.email().max(320),
    organizationName: z.string().trim().min(1).max(120),
    organizationSlug: z
      .string()
      .trim()
      .min(2)
      .max(64)
      .regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/, "Slug must be lowercase letters, numbers, and hyphens"),
    /** Optional ops actor label for audit (not a password). */
    createdByLabel: z.string().trim().min(1).max(120).default("ops"),
    /** Optional override TTL hours (1–168); defaults to API env. */
    ttlHours: z.number().int().min(1).max(168).optional(),
  })
  .strict();

export type CreatePilotBootstrapInvitationBody = z.infer<
  typeof createPilotBootstrapInvitationBodySchema
>;

export const acceptPilotBootstrapInvitationBodySchema = z
  .object({
    token: z.string().min(1).max(500),
    name: z.string().trim().min(1).max(120),
    password: z.string().min(12).max(200),
  })
  .strict();

export type AcceptPilotBootstrapInvitationBody = z.infer<
  typeof acceptPilotBootstrapInvitationBodySchema
>;

/** Live-pilot ₦100 checkout (allowlisted org/report only). */
export const livePilotCheckoutBodySchema = z
  .object({
    reportId: z.uuid(),
    idempotencyKey: z.string().trim().min(8).max(120),
    redirectUrl: z.url().max(500).optional(),
  })
  .strict();

export type LivePilotCheckoutBody = z.infer<typeof livePilotCheckoutBodySchema>;

/**
 * Ops-only synthetic test entitlements (M12-G).
 * Allowlisted codes only — never payments, subscriptions, or arbitrary scopes.
 * Publication (`xray.report_generate`) and PDF download (`xray.pdf_download`)
 * are issued as separate grants so denial paths can be tested independently.
 */
export const SYNTHETIC_ENTITLEMENT_CODES = [
  "xray.report_generate",
  "xray.pdf_download",
] as const;
export type SyntheticEntitlementCode = (typeof SYNTHETIC_ENTITLEMENT_CODES)[number];
/** @deprecated Prefer SYNTHETIC_ENTITLEMENT_CODES — kept for call-site clarity. */
export const SYNTHETIC_ENTITLEMENT_CODE = "xray.report_generate" as const;
export const SYNTHETIC_ENTITLEMENT_SOURCE_PREFIX = "synthetic_test:" as const;

export const syntheticEntitlementCodeSchema = z.enum(SYNTHETIC_ENTITLEMENT_CODES);

export const issueSyntheticEntitlementBodySchema = z
  .object({
    organizationId: z.uuid(),
    reportId: z.uuid(),
    code: syntheticEntitlementCodeSchema,
    /** Gate / ticket reference (e.g. M12-F). */
    acceptanceReference: z.string().trim().min(3).max(120),
    reason: z.string().trim().min(8).max(500),
    createdByLabel: z.string().trim().min(1).max(120).default("ops"),
    /** Grant TTL hours (1–24); defaults to API env. */
    ttlHours: z.number().int().min(1).max(24).optional(),
  })
  .strict();

export type IssueSyntheticEntitlementBody = z.infer<
  typeof issueSyntheticEntitlementBodySchema
>;

export const revokeSyntheticEntitlementBodySchema = z
  .object({
    organizationId: z.uuid(),
    reportId: z.uuid(),
    code: syntheticEntitlementCodeSchema,
    reason: z.string().trim().min(3).max(500),
    createdByLabel: z.string().trim().min(1).max(120).default("ops"),
  })
  .strict();

export type RevokeSyntheticEntitlementBody = z.infer<
  typeof revokeSyntheticEntitlementBodySchema
>;

/** Hidden probe product/price codes — never mutate public XRAY_PRO.NGN. */
export const LIVE_PILOT_PRODUCT_CODE = "XRAY_PRO_LIVE_PROBE" as const;
export const LIVE_PILOT_PRICE_CODE = "XRAY_PRO_LIVE_PROBE.NGN" as const;
export const LIVE_PILOT_AMOUNT_MINOR = 10_000 as const;

export const documentFormatSchema = z.enum(["PDF", "XLSX", "CSV"]);

export const createDocumentUploadBodySchema = z
  .object({
    filename: z.string().trim().min(1).max(255),
    declaredMimeType: z.string().trim().min(1).max(200).optional(),
    declaredFormat: documentFormatSchema.optional(),
    expectedByteSize: z.number().int().positive().max(50_000_000).optional(),
  })
  .strict();

export const reviewLineItemBodySchema = z
  .object({
    lineItemId: z.uuid(),
    action: z.enum(["CONFIRM", "CORRECT", "REJECT"]),
    newValue: z.string().trim().min(1).max(64).optional(),
    newConcept: z
      .enum([
        "REVENUE",
        "COST_OF_GOODS_SOLD",
        "GROSS_PROFIT",
        "OPERATING_EXPENSES",
        "OPERATING_PROFIT",
        "NET_PROFIT",
        "CASH_AND_EQUIVALENTS",
        "ACCOUNTS_RECEIVABLE",
        "ACCOUNTS_PAYABLE",
        "INVENTORY",
        "CURRENT_ASSETS",
        "CURRENT_LIABILITIES",
        "TOTAL_ASSETS",
        "TOTAL_LIABILITIES",
        "EQUITY",
        "INTEREST_BEARING_DEBT",
        "INTEREST_EXPENSE",
        "OPERATING_CASH_FLOW",
        "CAPITAL_EXPENDITURE",
        "PROFIT_BEFORE_TAX",
        "INCOME_TAX_EXPENSE",
        "OPENING_CASH_AND_EQUIVALENTS",
        "INVESTING_CASH_FLOW",
        "FINANCING_CASH_FLOW",
        "NET_CHANGE_IN_CASH",
        "SHARE_CAPITAL",
        "RETAINED_EARNINGS",
        "TAX_PAYABLE",
        "TOTAL_LIABILITIES_AND_EQUITY",
        "UNMAPPED",
      ])
      .optional(),
    reason: z.string().trim().min(1).max(500).optional(),
  })
  .strict();

export const DOCUMENTS_QUEUE = "documents" as const;

export type DocumentProcessJobPayload = {
  organizationId: string;
  documentId: string;
  processingJobId: string;
  actorUserId: string;
  correlationId?: string;
};

export const DIAGNOSTICS_QUEUE = "diagnostics" as const;

export const createDiagnosticRunBodySchema = z
  .object({
    documentIds: z.array(z.uuid()).min(1).max(20),
    currency: z
      .string()
      .trim()
      .min(3)
      .max(3)
      .regex(/^[A-Z]{3}$/)
      .optional(),
    periodLabel: z.string().trim().min(1).max(64).optional(),
  })
  .strict();

export type CreateDiagnosticRunBody = z.infer<typeof createDiagnosticRunBodySchema>;

export type DiagnosticRunJobPayload = {
  organizationId: string;
  diagnosticRunId: string;
  actorUserId: string;
  correlationId?: string;
};

export const periodTypeSchema = z.enum([
  "MONTHLY",
  "QUARTERLY",
  "ANNUAL",
  "CUSTOM",
  "UNKNOWN",
]);

export const consolidationScopeSchema = z.enum(["CONSOLIDATED", "ENTITY", "UNKNOWN"]);

export const updateStatementMetadataBodySchema = z
  .object({
    periodType: periodTypeSchema.optional(),
    fiscalYearEndMonth: z.number().int().min(1).max(12).nullable().optional(),
    consolidationScope: consolidationScopeSchema.optional(),
    entityName: z.string().trim().min(1).max(200).nullable().optional(),
    currency: z
      .string()
      .trim()
      .min(3)
      .max(3)
      .regex(/^[A-Z]{3}$/)
      .nullable()
      .optional(),
    periodStart: z.string().date().nullable().optional(),
    periodEnd: z.string().date().nullable().optional(),
    periodLabel: z.string().trim().min(1).max(64).nullable().optional(),
    confirm: z.boolean().optional(),
    note: z.string().trim().min(1).max(500).optional(),
  })
  .strict();

export type UpdateStatementMetadataBody = z.infer<typeof updateStatementMetadataBodySchema>;

export const assessReadinessBodySchema = z
  .object({
    documentIds: z.array(z.uuid()).min(1).max(20),
    diagnosticRunId: z.uuid().optional(),
  })
  .strict();

export type AssessReadinessBody = z.infer<typeof assessReadinessBodySchema>;

export const resolveReconciliationBodySchema = z
  .object({
    resolution: z.enum(["SELECT_AUTHORITATIVE", "CORRECT_VALUE", "DISMISS"]),
    selectedLineItemId: z.uuid().optional(),
    correctedValue: z.string().trim().min(1).max(64).optional(),
    reason: z.string().trim().min(1).max(500),
  })
  .strict();

export type ResolveReconciliationBody = z.infer<typeof resolveReconciliationBodySchema>;

export const createAiInterpretationBodySchema = z
  .object({
    diagnosticRunId: z.uuid(),
    userNotes: z.string().trim().max(2000).optional(),
  })
  .strict();

export type CreateAiInterpretationBody = z.infer<typeof createAiInterpretationBodySchema>;

export const editAiInterpretationBodySchema = z
  .object({
    summary: z.string().trim().min(1).max(4000).optional(),
    keyObservations: z.array(z.string().trim().min(1).max(1500)).max(25).optional(),
    risks: z.array(z.string().trim().min(1).max(1500)).max(25).optional(),
    limitations: z.array(z.string().trim().min(1).max(1500)).max(25).optional(),
    recommendations: z.array(z.string().trim().min(1).max(1500)).max(25).optional(),
    profitabilityInterpretation: z.string().trim().max(1500).optional(),
    liquidityInterpretation: z.string().trim().max(1500).optional(),
    solvencyInterpretation: z.string().trim().max(1500).optional(),
    efficiencyInterpretation: z.string().trim().max(1500).optional(),
    cashFlowInterpretation: z.string().trim().max(1500).optional(),
    dataQualityExplanation: z.string().trim().max(1500).optional(),
    trendCommentary: z.string().trim().max(1500).optional(),
  })
  .strict();

export type EditAiInterpretationBody = z.infer<typeof editAiInterpretationBodySchema>;

export const createXrayReportBodySchema = z
  .object({
    diagnosticRunId: z.uuid(),
    title: z.string().trim().min(1).max(200).optional(),
    aiInterpretationVersionId: z.uuid().optional(),
  })
  .strict();

export type CreateXrayReportBody = z.infer<typeof createXrayReportBodySchema>;

export const reportWorkflowBodySchema = z
  .object({
    note: z.string().trim().min(1).max(500).optional(),
  })
  .strict();

export type ReportWorkflowBody = z.infer<typeof reportWorkflowBodySchema>;

export {
  AlertDeduper,
  alertDedupeKey,
  alertSeverities,
  buildOperationalEvent,
  buildOpsAlertEvents,
  classifyClamAvHealth,
  classifyQueueBacklog,
  classifyWorkerHeartbeat,
  CLAMAV_STATUS_REDIS_KEY,
  DEAD_LETTER_GROWTH_DELTA,
  DEFAULT_ALERT_RULES,
  DOMAIN_DEFAULT_SEVERITY,
  emitDedupedOpsAlerts,
  operationalDomains,
  redactSensitive,
  WORKER_HEARTBEAT_REDIS_KEY,
  WORKER_HEARTBEAT_THRESHOLDS,
  type AlertRule,
  type AlertSeverity,
  type ClamAvHealthClassification,
  type ClamAvProbeState,
  type OperationalDomain,
  type OperationalEvent,
  type OpsQueueSnapshot,
  type WorkerHeartbeatFreshness,
  type WorkerHeartbeatPayload,
} from "./ops-monitoring";

export const AI_QUEUE = "ai" as const;
export const REPORTS_QUEUE = "reports" as const;

export type AiInterpretJobPayload = {
  organizationId: string;
  aiInterpretationRunId: string;
  actorUserId: string;
  correlationId?: string;
  userNotes?: string;
};

export type ReportRenderJobPayload = {
  organizationId: string;
  reportId: string;
  reportVersionId: string;
  actorUserId: string;
  correlationId?: string;
};
