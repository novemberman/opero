import { readFileSync, readdirSync, statSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

const GUIDE_ROOT = join(process.cwd(), "src/lib/guide");
const GUIDE_COMPONENTS = join(process.cwd(), "src/components/guide");

function collectFiles(dir: string): string[] {
  const out: string[] = [];
  for (const name of readdirSync(dir)) {
    const full = join(dir, name);
    if (statSync(full).isDirectory()) out.push(...collectFiles(full));
    else if (/\.(ts|tsx)$/.test(name) && !name.includes(".test.")) out.push(full);
  }
  return out;
}

describe("guide no-AI network smoke", () => {
  it("guide modules do not import AI panels, providers, or fetch helpers for LLM routes", () => {
    const files = [...collectFiles(GUIDE_ROOT), ...collectFiles(GUIDE_COMPONENTS)];
    expect(files.length).toBeGreaterThan(5);

    const forbiddenImports = [
      /from\s+["'][^"']*components\/ai\//,
      /from\s+["'][^"']*narrative-panel/,
      /from\s+["'][^"']*grounding-panel/,
      /submitExtractionReview/,
    ];
    const forbiddenRuntime = [
      /api\.openai\.com/,
      /\/organizations\/[^"'`\s]+\/ai\//,
      /https?:\/\/api\.anthropic\.com/,
    ];

    for (const file of files) {
      const source = readFileSync(file, "utf8");
      for (const pattern of forbiddenImports) {
        expect(source, `${file} matched ${pattern}`).not.toMatch(pattern);
      }
      for (const pattern of forbiddenRuntime) {
        expect(source, `${file} matched ${pattern}`).not.toMatch(pattern);
      }
      // Guide must not issue network calls itself.
      expect(source, `${file} uses fetch`).not.toMatch(/\bfetch\s*\(/);
      expect(source, `${file} uses apiFetch`).not.toMatch(/\bapiFetch\s*\(/);
    }
  });
});
