import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { loadCatalog } from "../src/core/catalog.js";
import { compileGuides } from "../src/core/compiler.js";
import { resolveSelection } from "../src/core/resolver.js";

const FIXTURE_DIR = join(import.meta.dirname, "fixtures", "catalog");

describe("compiler", () => {
  it("compiles deterministic guides with paired spec pointers and no spec pointer for git/ops", () => {
    const catalog = loadCatalog(FIXTURE_DIR);
    const preset = catalog.getPreset("mini-de")!;
    const resolved = resolveSelection(catalog, {
      activeDomains: preset.config.domains,
      selectedModuleIds: preset.config.modules,
    });

    const first = compileGuides({
      resolved,
      catalogVersion: "1.0.0",
      presetId: preset.config.id,
      specDir: "docs/spec",
    });
    const second = compileGuides({
      resolved,
      catalogVersion: "1.0.0",
      presetId: preset.config.id,
      specDir: "docs/spec",
    });

    expect(first).toEqual(second);
    expect(first.map((g) => g.filename)).toEqual([
      "INGESTION_GUIDE.md",
      "WAREHOUSE_GUIDE.md",
      "SERVING_GUIDE.md",
      "GIT_GUIDE.md",
      "OPS_GUIDE.md",
    ]);

    const ingestionGuide = first.find((g) => g.domain === "ingestion")!;
    expect(ingestionGuide.content).toContain("docs/spec/INGESTION_SPEC.md");
    expect(ingestionGuide.content).toContain("## 1. ");
    expect(ingestionGuide.content).toContain("Checklist Validasi Sebelum Selesai");

    const gitGuide = first.find((g) => g.domain === "git")!;
    expect(gitGuide.content).not.toContain("GIT_SPEC.md");

    const opsGuide = first.find((g) => g.domain === "ops")!;
    expect(opsGuide.content).not.toContain("OPS_SPEC.md");
  });
});
