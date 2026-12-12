import { existsSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, describe, expect, it } from "vitest";
import { loadCatalog } from "../src/core/catalog.js";
import { compileGuides } from "../src/core/compiler.js";
import {
  readManifest,
  renderAgentsMd,
  writeAgentsMd,
  writeGeneratedGuides,
  writeManifest,
} from "../src/core/generators.js";
import { resolveSelection } from "../src/core/resolver.js";
import { writeSpecTemplates } from "../src/core/spec-templates.js";

const FIXTURE_DIR = join(import.meta.dirname, "fixtures", "catalog");
const tempDirs: string[] = [];

function createTempDir(): string {
  const dir = mkdtempSync(join(tmpdir(), "data-playbook-gen-"));
  tempDirs.push(dir);
  return dir;
}

afterEach(() => {
  for (const dir of tempDirs.splice(0)) {
    rmSync(dir, { recursive: true, force: true });
  }
});

describe("generators & spec templates", () => {
  it("renders AGENTS.md pairing 6 data/observability domains with SPEC and keeping git/ops guide-only", () => {
    const content = renderAgentsMd({
      projectName: "analytics-core",
      outDir: "docs/guide",
      specDir: "docs/spec",
      domains: [
        "ingestion",
        "warehouse",
        "serving",
        "consumption",
        "orchestration",
        "observability",
        "git",
        "ops",
      ],
      catalogVersion: "1.1.0",
    });

    expect(content).toContain("[PROJECT_SPEC.md](./docs/spec/PROJECT_SPEC.md)");
    expect(content).toContain("[INGESTION_SPEC.md](./docs/spec/INGESTION_SPEC.md)");
    expect(content).toContain("[OBSERVABILITY_SPEC.md](./docs/spec/OBSERVABILITY_SPEC.md)");
    expect(content).toContain("[OBSERVABILITY_GUIDE.md](./docs/guide/OBSERVABILITY_GUIDE.md)");
    expect(content).toContain("*(tanpa SPEC — aturan murni)*");
    expect(content).not.toContain("GIT_SPEC.md");
    expect(content).not.toContain("OPS_SPEC.md");
  });

  it("writes spec templates non-destructively and never creates GIT_SPEC or OPS_SPEC", () => {
    const dir = createTempDir();
    const first = writeSpecTemplates({
      projectRoot: dir,
      domains: ["ingestion", "warehouse", "observability", "git", "ops"],
      projectName: "demo-de",
    });

    expect(first.created).toHaveLength(4); // PROJECT_SPEC + INGESTION + WAREHOUSE + OBSERVABILITY
    expect(existsSync(join(dir, "docs/spec/PROJECT_SPEC.md"))).toBe(true);
    expect(existsSync(join(dir, "docs/spec/INGESTION_SPEC.md"))).toBe(true);
    expect(existsSync(join(dir, "docs/spec/WAREHOUSE_SPEC.md"))).toBe(true);
    expect(existsSync(join(dir, "docs/spec/OBSERVABILITY_SPEC.md"))).toBe(true);
    expect(existsSync(join(dir, "docs/spec/GIT_SPEC.md"))).toBe(false);
    expect(existsSync(join(dir, "docs/spec/OPS_SPEC.md"))).toBe(false);

    const ingestionSpec = readFileSync(join(dir, "docs/spec/INGESTION_SPEC.md"), "utf8");
    expect(ingestionSpec).toContain("INGESTION_GUIDE.md");
    expect(ingestionSpec).toContain("Batas Dokumen");

    // Non-destructive on second run
    writeFileSync(join(dir, "docs/spec/INGESTION_SPEC.md"), "# custom user spec\n", "utf8");
    const second = writeSpecTemplates({
      projectRoot: dir,
      domains: ["ingestion", "warehouse", "observability", "git", "ops"],
    });
    expect(second.skipped).toHaveLength(4);
    expect(readFileSync(join(dir, "docs/spec/INGESTION_SPEC.md"), "utf8")).toBe(
      "# custom user spec\n",
    );
  });

  it("writes guides, manifest, and protects AGENTS.md from overwrite", () => {
    const dir = createTempDir();
    const catalog = loadCatalog(FIXTURE_DIR);
    const preset = catalog.getPreset("mini-de")!;
    const resolved = resolveSelection(catalog, {
      activeDomains: preset.config.domains,
      selectedModuleIds: preset.config.modules,
    });
    const compiled = compileGuides({ resolved, catalogVersion: "1.0.0", presetId: "mini-de" });

    const w1 = writeGeneratedGuides(dir, "docs/guide", compiled);
    expect(w1.written).toHaveLength(5);
    const w2 = writeGeneratedGuides(dir, "docs/guide", compiled);
    expect(w2.written).toHaveLength(0);
    expect(w2.unchanged).toHaveLength(5);

    writeManifest(dir, {
      schemaVersion: 1,
      catalogVersion: "1.0.0",
      outDir: "docs/guide",
      specDir: "docs/spec",
      domains: resolved.activeDomains,
      preset: "mini-de",
      selected: resolved.selected,
      resolved: resolved.resolvedIds,
    });
    expect(readManifest(dir)?.preset).toBe("mini-de");

    const a1 = writeAgentsMd(dir, {
      outDir: "docs/guide",
      specDir: "docs/spec",
      domains: resolved.activeDomains,
      catalogVersion: "1.0.0",
    });
    expect(a1.status).toBe("created");

    const a2 = writeAgentsMd(dir, {
      outDir: "docs/guide",
      specDir: "docs/spec",
      domains: resolved.activeDomains,
      catalogVersion: "1.0.0",
    });
    expect(a2.status).toBe("skipped");
  });
});
