import { execFileSync } from "node:child_process";
import { existsSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, describe, expect, it } from "vitest";

const PKG_ROOT = join(import.meta.dirname, "..", "..");
const BIN_PATH = join(PKG_ROOT, "cli", "dist", "index.js");
const FIXTURE_DIR = join(import.meta.dirname, "fixtures", "catalog");
const tempDirs: string[] = [];

function createTempDir(): string {
  const dir = mkdtempSync(join(tmpdir(), "data-playbook-e2e-"));
  tempDirs.push(dir);
  return dir;
}

function runBin(args: string[], cwd: string): string {
  return execFileSync(process.execPath, [BIN_PATH, ...args], {
    cwd,
    encoding: "utf8",
    env: {
      ...process.env,
      DATA_PLAYBOOK_CATALOG: FIXTURE_DIR,
    },
  });
}

afterEach(() => {
  for (const dir of tempDirs.splice(0)) {
    rmSync(dir, { recursive: true, force: true });
  }
});

describe("CLI E2E on compiled bundle", () => {
  it("runs full Stage 1 -> Stage 2 -> update -> reconfigure workflow on fixture", () => {
    const dir = createTempDir();

    const help = runBin(["--help"], dir);
    expect(help).toContain("kickoff");
    expect(help).toContain("form");
    expect(help).toContain("init");
    expect(help).toContain("update");
    expect(help).toContain("reconfigure");
    expect(help).toContain("list");
    expect(help).toContain("validate");

    // Stage 1: kickoff
    const kickOut = runBin(["kickoff", "--preset", "mini-de"], dir);
    expect(kickOut).toContain("data-playbook kickoff ready");
    expect(existsSync(join(dir, "SPEC_CHECKLIST.md"))).toBe(true);
    expect(existsSync(join(dir, "PLAYBOOK_FORM.md"))).toBe(true);
    expect(existsSync(join(dir, "docs/spec/PROJECT_SPEC.md"))).toBe(true);
    expect(existsSync(join(dir, "docs/spec/INGESTION_SPEC.md"))).toBe(true);
    expect(existsSync(join(dir, "docs/spec/GIT_SPEC.md"))).toBe(false);

    // Stage 2: dry-run then init --config
    const dryOut = runBin(["init", "--config", "PLAYBOOK_FORM.md", "--dry-run"], dir);
    expect(dryOut).toContain("Dry run selesai");
    expect(existsSync(join(dir, "AGENTS.md"))).toBe(false);

    const initOut = runBin(["init", "--config", "PLAYBOOK_FORM.md"], dir);
    expect(initOut).toContain("data-playbook init complete");
    expect(existsSync(join(dir, "AGENTS.md"))).toBe(true);
    expect(existsSync(join(dir, ".guides.json"))).toBe(true);
    expect(existsSync(join(dir, "docs/guide/INGESTION_GUIDE.md"))).toBe(true);

    // Customize AGENTS.md & SPEC, then verify update & reconfigure never overwrite them
    writeFileSync(join(dir, "AGENTS.md"), "# Custom AGENTS\n", "utf8");
    writeFileSync(join(dir, "docs/spec/INGESTION_SPEC.md"), "# Custom Spec\n", "utf8");

    const updOut = runBin(["update"], dir);
    expect(updOut).toContain("data-playbook update complete");
    expect(readFileSync(join(dir, "AGENTS.md"), "utf8")).toBe("# Custom AGENTS\n");
    expect(readFileSync(join(dir, "docs/spec/INGESTION_SPEC.md"), "utf8")).toBe("# Custom Spec\n");

    const recOut = runBin(["reconfigure", "--domains", "ingestion,warehouse,git", "--yes"], dir);
    expect(recOut).toContain("data-playbook reconfigure complete");
    expect(readFileSync(join(dir, "AGENTS.md"), "utf8")).toBe("# Custom AGENTS\n");

    const valOut = runBin(["validate", "--json"], dir);
    expect(JSON.parse(valOut).ok).toBe(true);
  });
});
