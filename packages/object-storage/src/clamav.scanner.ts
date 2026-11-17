import { createConnection } from "node:net";
import { MalwareScannerPort, type ScanResult } from "./scanner.port.js";

export type ClamAvPingResult =
  | { ok: true; status: "ok"; detail?: string }
  | { ok: false; status: "unavailable" | "unhealthy"; detail: string };

function sanitizeClamAvError(error: unknown): string {
  const raw = error instanceof Error ? error.message : "scanner unavailable";
  // Never leak host/port/IPs into ops payloads or logs.
  if (/timeout/i.test(raw)) return "ping_timeout";
  if (/ECONNREFUSED|ENOTFOUND|EHOSTUNREACH|ECONNRESET|EAI_AGAIN/i.test(raw)) {
    return "connection_failed";
  }
  return "scanner_unavailable";
}

/**
 * ClamAV clamd INSTREAM scanner. Fail closed on connection/protocol errors.
 */
export class ClamAvScanner extends MalwareScannerPort {
  constructor(
    private readonly host: string,
    private readonly port: number,
    private readonly timeoutMs = 30_000,
  ) {
    super();
  }

  async scan(buffer: Buffer): Promise<ScanResult> {
    try {
      const response = await this.instream(buffer);
      if (response.includes("OK") && !response.includes("FOUND")) {
        return { verdict: "CLEAN" };
      }
      if (response.includes("FOUND")) {
        const signature = response.replace("stream: ", "").replace(" FOUND", "").trim();
        return { verdict: "INFECTED", signature };
      }
      return { verdict: "ERROR", detail: response };
    } catch (error) {
      return {
        verdict: "UNAVAILABLE",
        detail: error instanceof Error ? error.message : "scanner unavailable",
      };
    }
  }

  /**
   * Lightweight clamd PING probe for ops monitoring (no file bytes transferred).
   * Does not expose host/port in the result — callers must not log infrastructure endpoints.
   */
  async ping(timeoutMs = 2_000): Promise<ClamAvPingResult> {
    try {
      const response = await this.command("zPING\0", timeoutMs);
      if (/^PONG$/i.test(response.trim())) {
        return { ok: true, status: "ok" };
      }
      return { ok: false, status: "unhealthy", detail: "unexpected_ping_response" };
    } catch (error) {
      return {
        ok: false,
        status: "unavailable",
        detail: sanitizeClamAvError(error),
      };
    }
  }

  private instream(buffer: Buffer): Promise<string> {
    return new Promise((resolve, reject) => {
      const socket = createConnection({ host: this.host, port: this.port });
      let data = "";
      const timer = setTimeout(() => {
        socket.destroy();
        reject(new Error("ClamAV scan timeout"));
      }, this.timeoutMs);

      socket.on("connect", () => {
        socket.write("zINSTREAM\0");
        const chunkSize = 2048;
        for (let offset = 0; offset < buffer.length; offset += chunkSize) {
          const chunk = buffer.subarray(offset, offset + chunkSize);
          const size = Buffer.alloc(4);
          size.writeUInt32BE(chunk.length, 0);
          socket.write(size);
          socket.write(chunk);
        }
        const end = Buffer.alloc(4);
        end.writeUInt32BE(0, 0);
        socket.write(end);
      });
      socket.on("data", (chunk) => {
        data += chunk.toString("utf8");
      });
      socket.on("end", () => {
        clearTimeout(timer);
        resolve(data.trim());
      });
      socket.on("error", (error) => {
        clearTimeout(timer);
        reject(error);
      });
    });
  }

  private command(payload: string, timeoutMs: number): Promise<string> {
    return new Promise((resolve, reject) => {
      const socket = createConnection({ host: this.host, port: this.port });
      let data = "";
      const timer = setTimeout(() => {
        socket.destroy();
        reject(new Error("ClamAV ping timeout"));
      }, timeoutMs);

      socket.on("connect", () => {
        socket.write(payload);
      });
      socket.on("data", (chunk) => {
        data += chunk.toString("utf8");
        // clamd may keep the connection open; resolve on first complete line.
        if (data.includes("\0") || /\n/.test(data) || /PONG/i.test(data)) {
          clearTimeout(timer);
          socket.destroy();
          resolve(data.replace(/\0/g, "").trim());
        }
      });
      socket.on("end", () => {
        clearTimeout(timer);
        resolve(data.replace(/\0/g, "").trim());
      });
      socket.on("error", (error) => {
        clearTimeout(timer);
        reject(error);
      });
    });
  }
}
