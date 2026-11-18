import { RESEND_API_BASE_URL, RESEND_DEFAULT_TIMEOUT_MS } from "./resend-provider.js";

export type InboundAttachmentDescriptor = {
  id: string;
  filename: string;
  contentType: string;
  sizeBytes: number;
  downloadUrl: string;
};

export type InboundAttachmentSource = {
  listAttachments(providerEmailId: string): Promise<InboundAttachmentDescriptor[]>;
  downloadAttachment(downloadUrl: string): Promise<Buffer>;
};

export type ResendReceivingFetchLike = (
  input: string,
  init: {
    method: "GET";
    headers: Record<string, string>;
    signal: AbortSignal;
  },
) => Promise<{
  ok: boolean;
  status: number;
  headers: { get(name: string): string | null };
  arrayBuffer(): Promise<ArrayBuffer>;
  text(): Promise<string>;
}>;

/**
 * Authenticated Resend Receiving API client.
 * Attachment bytes are fetched only after a signed/authorized list or download URL.
 */
export class ResendReceivingClient implements InboundAttachmentSource {
  private readonly apiKey: string;
  private readonly timeoutMs: number;
  private readonly fetchImpl: ResendReceivingFetchLike;

  constructor(options: {
    apiKey: string;
    timeoutMs?: number;
    fetchImpl?: ResendReceivingFetchLike;
  }) {
    const apiKey = options.apiKey?.trim();
    if (!apiKey) {
      throw new Error("RESEND_API_KEY is required for inbound attachment hydration");
    }
    this.apiKey = apiKey;
    this.timeoutMs = options.timeoutMs ?? RESEND_DEFAULT_TIMEOUT_MS;
    this.fetchImpl = options.fetchImpl ?? ((input, init) => fetch(input, init));
  }

  async listAttachments(providerEmailId: string): Promise<InboundAttachmentDescriptor[]> {
    const id = providerEmailId.trim();
    if (!id || id.includes("/") || id.includes("..")) {
      throw new Error("Invalid provider email id");
    }
    const url = `${RESEND_API_BASE_URL}/emails/receiving/${encodeURIComponent(id)}/attachments`;
    const response = await this.request(url, {
      Authorization: `Bearer ${this.apiKey}`,
      Accept: "application/json",
      "User-Agent": "opero-email/1.0",
    });
    if (!response.ok) {
      throw new Error(`Resend attachment list failed (HTTP ${response.status})`);
    }
    const text = await response.text();
    const parsed = JSON.parse(text) as {
      data?: Array<Record<string, unknown>>;
    };
    const rows = Array.isArray(parsed.data) ? parsed.data : [];
    return rows.map((row) => ({
      id: String(row.id ?? ""),
      filename: String(row.filename ?? "attachment.bin"),
      contentType: String(row.content_type ?? "application/octet-stream"),
      sizeBytes: Number(row.size ?? 0),
      downloadUrl: String(row.download_url ?? ""),
    }));
  }

  async downloadAttachment(downloadUrl: string): Promise<Buffer> {
    if (!downloadUrl.startsWith("https://")) {
      throw new Error("Attachment download URL must be https");
    }
    const response = await this.request(downloadUrl, {
      Accept: "*/*",
      "User-Agent": "opero-email/1.0",
    });
    if (!response.ok) {
      throw new Error(`Attachment download failed (HTTP ${response.status})`);
    }
    const bytes = Buffer.from(await response.arrayBuffer());
    return bytes;
  }

  private async request(
    url: string,
    headers: Record<string, string>,
  ): Promise<{
    ok: boolean;
    status: number;
    headers: { get(name: string): string | null };
    arrayBuffer(): Promise<ArrayBuffer>;
    text(): Promise<string>;
  }> {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), this.timeoutMs);
    try {
      return await this.fetchImpl(url, {
        method: "GET",
        headers,
        signal: controller.signal,
      });
    } finally {
      clearTimeout(timer);
    }
  }
}

/** In-memory source for isolated tests — never performs network I/O. */
export class MockInboundAttachmentSource implements InboundAttachmentSource {
  constructor(private readonly attachments: InboundAttachmentDescriptor[] = []) {}

  readonly downloadedUrls: string[] = [];

  async listAttachments(_providerEmailId: string): Promise<InboundAttachmentDescriptor[]> {
    return this.attachments.map((a) => ({ ...a }));
  }

  async downloadAttachment(downloadUrl: string): Promise<Buffer> {
    this.downloadedUrls.push(downloadUrl);
    const match = this.attachments.find((a) => a.downloadUrl === downloadUrl);
    if (!match) {
      throw new Error("Unknown mock attachment download URL");
    }
    // Payload is provided via downloadUrl scheme mock://base64,<payload>
    if (downloadUrl.startsWith("mock://base64,")) {
      return Buffer.from(downloadUrl.slice("mock://base64,".length), "base64");
    }
    return Buffer.from(`mock-bytes:${match.id}`);
  }
}

/** Standard EICAR antivirus test string (harmless). */
export const EICAR_TEST_STRING =
  "X5O!P%@AP[4\\PZX54(P^)7CC)7}$EICAR-STANDARD-ANTIVIRUS-TEST-FILE!$H+H*";

export function mockEicarAttachment(overrides?: Partial<InboundAttachmentDescriptor>): InboundAttachmentDescriptor {
  const body = Buffer.from(EICAR_TEST_STRING, "utf8");
  return {
    id: overrides?.id ?? "att_eicar",
    filename: overrides?.filename ?? "eicar.com",
    contentType: overrides?.contentType ?? "text/plain",
    sizeBytes: overrides?.sizeBytes ?? body.length,
    downloadUrl: overrides?.downloadUrl ?? `mock://base64,${body.toString("base64")}`,
  };
}
