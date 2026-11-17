/**
 * Korapay settlement / payout provider adapters (M15-R1).
 *
 * Charge APIs remain the supported Korapay surface in Opero.
 * Settlement list / payout list / balance attribution are explicit unsupported or
 * unauthorized states until owner restores API scopes and authorizes read probes.
 *
 * No live network calls are made unless a fetchImpl is injected (tests use mocks).
 */

import type {
  PayoutEvidenceRecord,
  ProviderCapabilityResult,
  SettlementEvidenceRecord,
} from "./settlement-reconciliation.js";

export type SettlementProviderAdapter = {
  readonly name: "korapay";
  listSettlements(input?: {
    currency?: string;
  }): Promise<ProviderCapabilityResult<SettlementEvidenceRecord[]>>;
  listPayouts(input?: {
    currency?: string;
  }): Promise<ProviderCapabilityResult<PayoutEvidenceRecord[]>>;
  /**
   * Wallet balance is aggregate only — never attributable to a charge.
   * Adapters must return UNAVAILABLE/UNSUPPORTED or flag non-attributable.
   */
  getWalletBalance(input?: {
    currency?: string;
  }): Promise<
    ProviderCapabilityResult<{ currency: string; availableMinor: number; attributable: false }>
  >;
};

/**
 * Default posture: settlement/payout listing not wired in Opero charge provider.
 * Use for local reconciliation reports without fabricating evidence.
 */
export class UnsupportedKorapaySettlementAdapter implements SettlementProviderAdapter {
  readonly name = "korapay" as const;

  async listSettlements(): Promise<ProviderCapabilityResult<SettlementEvidenceRecord[]>> {
    return {
      ok: false,
      state: "UNSUPPORTED",
      detail:
        "Korapay settlements list is not implemented in Opero charge provider; use owner dashboard attestation",
    };
  }

  async listPayouts(): Promise<ProviderCapabilityResult<PayoutEvidenceRecord[]>> {
    return {
      ok: false,
      state: "UNSUPPORTED",
      detail:
        "Korapay payouts list is not implemented in Opero charge provider; use owner dashboard attestation",
    };
  }

  async getWalletBalance(): Promise<
    ProviderCapabilityResult<{ currency: string; availableMinor: number; attributable: false }>
  > {
    return {
      ok: false,
      state: "UNSUPPORTED",
      detail: "Wallet balance is never used as charge settlement proof",
    };
  }
}

/**
 * Read-only HTTP adapter for Korapay merchant settlement/payout endpoints.
 * Inject fetchImpl in tests. Live calls require owner authorization.
 */
export class KorapaySettlementReadAdapter implements SettlementProviderAdapter {
  readonly name = "korapay" as const;
  private readonly secretKey: string;
  private readonly baseUrl: string;
  private readonly fetchImpl: typeof fetch;

  constructor(config: {
    secretKey: string;
    baseUrl?: string;
    fetchImpl?: typeof fetch;
  }) {
    if (!config.secretKey || config.secretKey.length < 8) {
      throw new Error("Korapay secret key is required");
    }
    this.secretKey = config.secretKey;
    this.baseUrl = (config.baseUrl ?? "https://api.korapay.com").replace(/\/$/, "");
    this.fetchImpl = config.fetchImpl ?? fetch;
  }

  private async getJson(path: string): Promise<ProviderCapabilityResult<unknown>> {
    let response: Response;
    try {
      response = await this.fetchImpl(`${this.baseUrl}${path}`, {
        method: "GET",
        headers: {
          Authorization: `Bearer ${this.secretKey}`,
          Accept: "application/json",
        },
      });
    } catch {
      return { ok: false, state: "UNAVAILABLE", detail: "network_error" };
    }
    if (response.status === 401 || response.status === 403) {
      return {
        ok: false,
        state: "UNAUTHORIZED",
        detail: `HTTP ${response.status}`,
      };
    }
    if (response.status === 404) {
      return {
        ok: false,
        state: "UNSUPPORTED",
        detail: `HTTP ${response.status}`,
      };
    }
    if (!response.ok) {
      return {
        ok: false,
        state: "UNAVAILABLE",
        detail: `HTTP ${response.status}`,
      };
    }
    try {
      return { ok: true, data: await response.json() };
    } catch {
      return { ok: false, state: "UNAVAILABLE", detail: "invalid_json" };
    }
  }

  async listSettlements(): Promise<ProviderCapabilityResult<SettlementEvidenceRecord[]>> {
    const result = await this.getJson("/merchant/api/v1/settlements");
    if (!result.ok) return result;
    const rows = normalizeSettlementRows(result.data);
    if (rows.length === 0) {
      return { ok: false, state: "EMPTY", detail: "No settlement batches returned" };
    }
    return { ok: true, data: rows };
  }

  async listPayouts(): Promise<ProviderCapabilityResult<PayoutEvidenceRecord[]>> {
    const result = await this.getJson("/merchant/api/v1/payouts");
    if (!result.ok) return result;
    const rows = normalizePayoutRows(result.data);
    if (rows.length === 0) {
      return { ok: false, state: "EMPTY", detail: "No payouts returned" };
    }
    return { ok: true, data: rows };
  }

  async getWalletBalance(input?: {
    currency?: string;
  }): Promise<
    ProviderCapabilityResult<{ currency: string; availableMinor: number; attributable: false }>
  > {
    const currency = (input?.currency ?? "NGN").toUpperCase();
    const result = await this.getJson(`/merchant/api/v1/balances/${currency}`);
    if (!result.ok) return result;
    const availableMinor = extractAvailableMinor(result.data);
    if (availableMinor == null) {
      return { ok: false, state: "EMPTY", detail: "Balance payload missing available amount" };
    }
    // Explicitly non-attributable — callers must not PASS settlement from this.
    return {
      ok: true,
      data: { currency, availableMinor, attributable: false },
    };
  }
}

function asRecord(value: unknown): Record<string, unknown> | null {
  return value && typeof value === "object" && !Array.isArray(value)
    ? (value as Record<string, unknown>)
    : null;
}

function normalizeSettlementRows(payload: unknown): SettlementEvidenceRecord[] {
  const root = asRecord(payload);
  const data = root?.data;
  const list = Array.isArray(data)
    ? data
    : Array.isArray((asRecord(data) as { settlements?: unknown } | null)?.settlements)
      ? ((asRecord(data) as { settlements: unknown[] }).settlements)
      : Array.isArray(payload)
        ? payload
        : [];
  return list.flatMap((row) => {
    const r = asRecord(row);
    if (!r) return [];
    const batchId = String(r.id ?? r.batch_id ?? r.batchId ?? "");
    if (!batchId) return [];
    const refsRaw = r.references ?? r.transactions ?? [];
    const references = Array.isArray(refsRaw)
      ? refsRaw.map((item) => {
          if (typeof item === "string") return item;
          const rec = asRecord(item);
          return String(rec?.reference ?? rec?.payment_reference ?? "");
        }).filter(Boolean)
      : [];
    return [
      {
        provider: "korapay" as const,
        batchId,
        status: mapSettlementStatus(String(r.status ?? "unknown")),
        currency: String(r.currency ?? "NGN").toUpperCase(),
        amountMinor:
          typeof r.amount_minor === "number"
            ? r.amount_minor
            : typeof r.amount === "number"
              ? Math.round(r.amount * 100)
              : null,
        references,
        settledAt: typeof r.settled_at === "string" ? r.settled_at : null,
        source: "provider_api" as const,
      },
    ];
  });
}

function normalizePayoutRows(payload: unknown): PayoutEvidenceRecord[] {
  const root = asRecord(payload);
  const data = root?.data;
  const list = Array.isArray(data)
    ? data
    : Array.isArray((asRecord(data) as { payouts?: unknown } | null)?.payouts)
      ? ((asRecord(data) as { payouts: unknown[] }).payouts)
      : Array.isArray(payload)
        ? payload
        : [];
  return list.flatMap((row) => {
    const r = asRecord(row);
    if (!r) return [];
    const payoutId = String(r.id ?? r.payout_id ?? r.payoutId ?? "");
    if (!payoutId) return [];
    return [
      {
        provider: "korapay" as const,
        payoutId,
        status: mapPayoutStatus(String(r.status ?? "unknown")),
        currency: String(r.currency ?? "NGN").toUpperCase(),
        amountMinor:
          typeof r.amount_minor === "number"
            ? r.amount_minor
            : typeof r.amount === "number"
              ? Math.round(r.amount * 100)
              : null,
        bankReference:
          typeof r.bank_reference === "string"
            ? r.bank_reference
            : typeof r.bankReference === "string"
              ? r.bankReference
              : null,
        valueDate: typeof r.value_date === "string" ? r.value_date : null,
        source: "provider_api" as const,
      },
    ];
  });
}

function mapSettlementStatus(
  status: string,
): SettlementEvidenceRecord["status"] {
  const s = status.toLowerCase();
  if (s.includes("dispute")) return "disputed";
  if (s.includes("delay") || s === "processing") return "delayed";
  if (s === "settled" || s === "success" || s === "completed") return "settled";
  if (s === "pending" || s === "scheduled") return "pending";
  if (s === "failed" || s === "reversed") return "failed";
  return "unknown";
}

function mapPayoutStatus(status: string): PayoutEvidenceRecord["status"] {
  const s = status.toLowerCase();
  if (s === "success" || s === "successful" || s === "completed") return "success";
  if (s === "pending" || s === "processing") return "pending";
  if (s === "failed" || s === "reversed") return "failed";
  return "unknown";
}

function extractAvailableMinor(payload: unknown): number | null {
  const root = asRecord(payload);
  const data = asRecord(root?.data) ?? root;
  if (!data) return null;
  if (typeof data.available_balance === "number") {
    return Math.round(data.available_balance * 100);
  }
  if (typeof data.availableMinor === "number") return data.availableMinor;
  if (typeof data.available_balance_minor === "number") return data.available_balance_minor;
  return null;
}

export function createSettlementProviderAdapter(input: {
  mode: "unsupported" | "korapay-read";
  secretKey?: string;
  baseUrl?: string;
  fetchImpl?: typeof fetch;
}): SettlementProviderAdapter {
  if (input.mode === "unsupported") {
    return new UnsupportedKorapaySettlementAdapter();
  }
  if (!input.secretKey) {
    throw new Error("secretKey required for korapay-read settlement adapter");
  }
  return new KorapaySettlementReadAdapter({
    secretKey: input.secretKey,
    baseUrl: input.baseUrl,
    fetchImpl: input.fetchImpl,
  });
}
