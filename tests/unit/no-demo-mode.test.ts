// @vitest-environment node
import { readdirSync, readFileSync, statSync } from "node:fs";
import { join, relative } from "node:path";
import { describe, expect, it } from "vitest";

const ROOT = process.cwd();
const SCAN_DIRS = ["app", "components", "lib", "scripts"] as const;
const SOURCE_EXTENSIONS = new Set([".ts", ".tsx", ".js", ".mjs", ".cjs"]);

const FORBIDDEN_PATTERNS: ReadonlyArray<{ label: string; regex: RegExp }> = [
  { label: "DEMO_MODE", regex: /\bDEMO_MODE\b/ },
  { label: "Demo User", regex: /Demo User/i },
  { label: "Quick Demo", regex: /Quick Demo/i },
  { label: "@creditsetu.demo", regex: /@creditsetu\.demo/i },
];

function collectFiles(dirPath: string): string[] {
  const results: string[] = [];
  for (const entry of readdirSync(dirPath)) {
    if (entry === "node_modules" || entry === ".next") continue;
    const full = join(dirPath, entry);
    const stat = statSync(full);
    if (stat.isDirectory()) {
      results.push(...collectFiles(full));
    } else if (
      Array.from(SOURCE_EXTENSIONS).some((ext) => entry.endsWith(ext))
    ) {
      results.push(full);
    }
  }
  return results;
}

describe("No demo mode CI guard", () => {
  it("forbids DEMO_MODE, Demo User, Quick Demo, and @creditsetu.demo across runtime & script sources", () => {
    const violations: string[] = [];

    for (const dir of SCAN_DIRS) {
      const files = collectFiles(join(ROOT, dir));
      for (const filePath of files) {
        const rel = relative(ROOT, filePath).replace(/\\/g, "/");
        if (rel.startsWith("tests/fixtures/")) continue;

        const content = readFileSync(filePath, "utf8");
        for (const { label, regex } of FORBIDDEN_PATTERNS) {
          if (regex.test(content)) {
            violations.push(`${rel}: matched ${label}`);
          }
        }
      }
    }

    expect(violations).toEqual([]);
  });
});
