/**
 * Plan-doc code-reference check (THR-2273): backticked code names and repo paths
 * must resolve in the tree or be declared new. Tests bundle the REAL script into a
 * throwaway git repo (same pattern as lint-plan-doc-bare.test.ts) whose `src/` holds
 * the fixture identifiers, so the repo's own tree is never the oracle.
 */
import { execFileSync, spawnSync } from "node:child_process";
import { copyFileSync, mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { buildSync } from "esbuild";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { SUBPROCESS_TEST_TIMEOUT_MS } from "../../src/testing/testTimeouts";

const REPO_ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../..");
const SCRIPT = path.join(REPO_ROOT, "scripts", "lint-plan-doc.ts");
const TEMPLATE = path.join(REPO_ROOT, "Docs", "plans", "_template.md");

let root = "";
let bundle = "";

beforeAll(() => {
  root = mkdtempSync(path.join(tmpdir(), "lint-code-refs-"));
  execFileSync("git", ["init", "-q"], { cwd: root });
  mkdirSync(path.join(root, "Docs", "plans"), { recursive: true });
  mkdirSync(path.join(root, "src", "engine"), { recursive: true });
  copyFileSync(TEMPLATE, path.join(root, "Docs", "plans", "_template.md"));
  writeFileSync(
    path.join(root, "src", "engine", "fixture.ts"),
    [
      "export type EdgeType = 'located_at' | 'bonded_to';",
      "export const MAX_BOND_STRENGTH = 5;",
      "export interface BondLedger { id: string }",
      "export function resolveBondTier(): void {}",
      "",
    ].join("\n"),
  );
  bundle = path.join(root, ".cache", "lint-plan-doc.mjs");
  buildSync({ entryPoints: [SCRIPT], bundle: true, platform: "node", format: "esm", outfile: bundle, logLevel: "silent" });
});

afterAll(() => {
  rmSync(root, { recursive: true, force: true });
});

function lint(body: string, extra: string[] = []): { status: number | null; stdout: string } {
  const rel = "Docs/plans/2026-11-30-thr-9999-fixture.md";
  writeFileSync(path.join(root, rel), `# Fixture\n\n${body}\n`);
  const result = spawnSync(process.execPath, [bundle, rel, ...extra], { cwd: root, encoding: "utf8" });
  return { status: result.status, stdout: result.stdout };
}

function refLines(stdout: string): string[] {
  return stdout.split("\n").filter((l) => l.includes("code-ref-"));
}

describe("plan-doc code references (THR-2273)", () => {
  it("is silent for names that resolve", () => {
    const { stdout } = lint("Uses `BondLedger`, `MAX_BOND_STRENGTH`, `located_at`, `resolveBondTier()`.");
    expect(refLines(stdout)).toEqual([]);
    expect(stdout).toContain("code-refs: 0 unresolved, 0 collision(s)");
  }, SUBPROCESS_TEST_TIMEOUT_MS);

  it("reports an unresolved name with file and line", () => {
    const { stdout } = lint("Intro.\n\nKeys on `PhantomLadder` here.");
    const hits = refLines(stdout);
    expect(hits).toHaveLength(1);
    expect(hits[0]).toMatch(/^\[WARN\] code-ref-unresolved Docs\/plans\/2026-11-30-thr-9999-fixture\.md:5 `PhantomLadder`/u);
  }, SUBPROCESS_TEST_TIMEOUT_MS);

  it("is warn by default and error under --strict", () => {
    const warn = lint("`PhantomLadder`");
    expect(warn.status).toBe(0);
    const strict = lint("`PhantomLadder`", ["--strict"]);
    expect(refLines(strict.stdout)[0]).toContain("[ERROR]");
    expect(strict.status).toBe(1);
  }, SUBPROCESS_TEST_TIMEOUT_MS);

  it("exempts names declared in a ## New names section or with inline (new)", () => {
    const { stdout } = lint(
      "Adds `BrandNewThing` (new) and uses `OtherNewThing`.\n\n## New names\n\n- `OtherNewThing` — a type\n- `new_edge_kind` — an edge",
    );
    expect(refLines(stdout)).toEqual([]);
  }, SUBPROCESS_TEST_TIMEOUT_MS);

  it("flags a declared-new name that already exists as a collision", () => {
    const { stdout } = lint("Adds `BondLedger` (new).");
    const hits = refLines(stdout);
    expect(hits).toHaveLength(1);
    expect(hits[0]).toContain("code-ref-collision");
    expect(hits[0]).toContain("already exists");
  }, SUBPROCESS_TEST_TIMEOUT_MS);

  it("ignores names inside fenced code blocks", () => {
    const { stdout } = lint("```ts\nconst x: PhantomLadder = 1;\n// `PhantomLadder`\n```\n");
    expect(refLines(stdout)).toEqual([]);
  }, SUBPROCESS_TEST_TIMEOUT_MS);

  it("checks repo paths: existing is silent, missing is reported", () => {
    const { stdout } = lint("See `src/engine/fixture.ts:3` and `src/engine/gone.ts`.");
    const hits = refLines(stdout);
    expect(hits).toHaveLength(1);
    expect(hits[0]).toContain("`src/engine/gone.ts`");
  }, SUBPROCESS_TEST_TIMEOUT_MS);

  it("suggests the nearest existing identifier for a near-miss", () => {
    const { stdout } = lint("Reads `resolveBondTiers()` and `bonded_too`.");
    const hits = refLines(stdout);
    expect(hits).toHaveLength(2);
    expect(hits[0]).toContain("nearest existing: `resolveBondTier`");
    expect(hits[1]).toContain("nearest existing: `bonded_to`");
  }, SUBPROCESS_TEST_TIMEOUT_MS);

  it("does not extract bare camelCase, single words or prose spans", () => {
    const { stdout } = lint("Props `someProp`, word `engine`, phrase `not a name`, `Foo`.");
    expect(refLines(stdout)).toEqual([]);
  }, SUBPROCESS_TEST_TIMEOUT_MS);
});
