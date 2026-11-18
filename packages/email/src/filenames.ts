// Control chars intentionally rejected in attachment filenames.
const UNSAFE = new RegExp(`[<>:"|?*${String.fromCharCode(0)}-${String.fromCharCode(0x1f)}]`, "g");

/**
 * Strip path components and unsafe characters. Never use client path segments for storage keys.
 */
export function sanitizeAttachmentFilename(input: string): string {
  const base = input.replaceAll("\\", "/").split("/").pop() ?? "attachment";
  const cleaned = base.replace(UNSAFE, "_").replace(/^\.+/, "").trim();
  if (!cleaned || cleaned === "." || cleaned === "..") {
    return "attachment.bin";
  }
  return cleaned.slice(0, 180);
}

export function assertSafeAttachmentFilename(input: string): void {
  if (input.includes("..") || input.includes("/") || input.includes("\\") || input.includes("\0")) {
    throw new Error("Unsafe attachment filename rejected");
  }
}
