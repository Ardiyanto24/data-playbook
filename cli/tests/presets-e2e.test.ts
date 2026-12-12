import { existsSync, mkdtempSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, describe, expect, it } from "vitest";
import { runInit } from "../src/commands/init.js";
import { runKickoff } from "../src/commands/kickoff.js";
import { runUpdate } from "../src/commands/update.js";
import { loadCatalog } from "../src/core/catalog.js";
import { compileGuides } from "../src/core/compiler.js";
import { resolveSelection } from "../src/core/resolver.js";
import { generateSpecChecklist } from "../src/core/spec-checklist.js";
import { generateWebFormHtml } from "../src/core/web-form.js";

const PKG_ROOT = join(import.meta.dirname, "..", "..");
const tempDirs: string[] = [];

function createTempDir(): string {
  const dir = mkdtempSync(join(tmpdir(), "data-playbook-preset-"));
  tempDirs.push(dir);
  return dir;
}

function silentIO() {
  const out: string[] = [];
  const err: string[] = [];
  return {
    io: { stdout: (t: string) => out.push(t), stderr: (t: string) => err.push(t) },
    out,
    err,
  };
}

afterEach(() => {
  for (const dir of tempDirs.splice(0)) {
    rmSync(dir, { recursive: true, force: true });
  }
});

describe("4 presets E2E & partial domain compilation", () => {
  const catalog = loadCatalog(PKG_ROOT);

  it("compiles all 4 presets deterministically and runs full kickoff -> init -> update flow", async () => {
    expect(catalog.presets.map((p) => p.config.id)).toEqual([
      "bigquery-airflow-cloud",
      "duckdb-dbt-pg-lite",
      "pg-all-in-one-mvp",
      "vps-clickhouse-pg-serving",
    ]);

    for (const preset of catalog.presets) {
      const dir = createTempDir();
      const cap = silentIO();

      const kCode = runKickoff({
        projectRoot: dir,
        catalogDir: PKG_ROOT,
        preset: preset.config.id,
        io: cap.io,
      });
      expect(kCode).toBe(0);
      expect(existsSync(join(dir, "docs/spec/PROJECT_SPEC.md"))).toBe(true);
      expect(existsSync(join(dir, "docs/spec/INGESTION_SPEC.md"))).toBe(true);
      expect(existsSync(join(dir, "docs/spec/OBSERVABILITY_SPEC.md"))).toBe(true);
      expect(existsSync(join(dir, "docs/spec/GIT_SPEC.md"))).toBe(false);
      expect(existsSync(join(dir, "docs/spec/OPS_SPEC.md"))).toBe(false);

      const iCode = await runInit({
        projectRoot: dir,
        catalogDir: PKG_ROOT,
        config: "PLAYBOOK_FORM.md",
        io: cap.io,
      });
      expect(iCode).toBe(0);
      expect(existsSync(join(dir, "docs/guide/OBSERVABILITY_GUIDE.md"))).toBe(true);

      const agents = readFileSync(join(dir, "AGENTS.md"), "utf8");
      expect(agents).toContain("INGESTION_SPEC.md");
      expect(agents).toContain("INGESTION_GUIDE.md");
      expect(agents).toContain("OBSERVABILITY_SPEC.md");
      expect(agents).toContain("OBSERVABILITY_GUIDE.md");
      expect(agents).toContain("*(tanpa SPEC — aturan murni)*");
      expect(agents).not.toContain("GIT_SPEC.md");
      expect(agents).not.toContain("OPS_SPEC.md");

      const firstGuide = readFileSync(join(dir, "docs/guide/WAREHOUSE_GUIDE.md"), "utf8");
      const uCode = runUpdate({ projectRoot: dir, catalogDir: PKG_ROOT, io: cap.io });
      expect(uCode).toBe(0);
      const secondGuide = readFileSync(join(dir, "docs/guide/WAREHOUSE_GUIDE.md"), "utf8");
      expect(secondGuide).toBe(firstGuide);
    }
  });

  it("supports partial-domain projects (warehouse + serving + git only)", async () => {
    const dir = createTempDir();
    const cap = silentIO();
    const code = await runInit({
      projectRoot: dir,
      catalogDir: PKG_ROOT,
      domains: "warehouse,serving,git",
      modules: [
        "warehouse/paradigm/elt",
        "warehouse/layering/staging-int-mart",
        "warehouse/modeling/obt-wide",
        "warehouse/topology/single-warehouse",
        "warehouse/engine/duckdb",
        "warehouse/transform/dbt",
        "warehouse/tenancy/single-tenant",
        "warehouse/scd/scd-type-1",
        "serving/topology/dedicated-serving-db",
        "serving/cadence/uniform-push",
        "serving/ddl/migration-managed",
        "serving/retention/full-history",
        "serving/store/postgres-serving",
        "serving/pusher/engine-native-bridge",
        "serving/sync/atomic-full-swap",
        "git/branching/trunk-main",
        "git/team/solo",
        "git/versioning/unified",
        "git/data-ci/ci-static-unit",
      ].join(","),
      yes: true,
      io: cap.io,
    });
    expect(code).toBe(0);
    expect(existsSync(join(dir, "docs/guide/WAREHOUSE_GUIDE.md"))).toBe(true);
    expect(existsSync(join(dir, "docs/guide/SERVING_GUIDE.md"))).toBe(true);
    expect(existsSync(join(dir, "docs/guide/GIT_GUIDE.md"))).toBe(true);
    expect(existsSync(join(dir, "docs/guide/INGESTION_GUIDE.md"))).toBe(false);
    expect(existsSync(join(dir, "docs/guide/OBSERVABILITY_GUIDE.md"))).toBe(false);
    expect(existsSync(join(dir, "docs/guide/OPS_GUIDE.md"))).toBe(false);
  });

  it("produces clean full SPEC_CHECKLIST.md (0 _core items) and valid Web Form HTML (0 em dashes)", () => {
    const checklist = generateSpecChecklist(catalog);
    expect(checklist).not.toContain("/_core");
    expect(checklist).toContain("vps-clickhouse-pg-serving");
    expect(checklist).toContain("OBSERVABILITY_SPEC.md");

    const html = generateWebFormHtml(catalog);
    expect(html).not.toContain("—");
    const scriptMatches = Array.from(html.matchAll(/<script>([\s\S]*?)<\/script>/g));
    expect(scriptMatches.length).toBeGreaterThanOrEqual(1);
    for (const m of scriptMatches) {
      expect(() => new Function(m[1]!)).not.toThrow();
    }

    // Direct compile check on preset 1
    const preset = catalog.getPreset("vps-clickhouse-pg-serving")!;
    const resolved = resolveSelection(catalog, {
      activeDomains: preset.config.domains,
      selectedModuleIds: preset.config.modules,
    });
    const compiled = compileGuides({ resolved, catalogVersion: catalog.version, presetId: preset.config.id });
    expect(compiled).toHaveLength(8);
  });
});
