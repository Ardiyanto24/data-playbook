import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { loadCatalog } from "../src/core/catalog.js";
import { generateSpecChecklist } from "../src/core/spec-checklist.js";

const FIXTURE_DIR = join(import.meta.dirname, "fixtures", "catalog");

describe("spec-checklist", () => {
  it("excludes all _core modules and enforces strict SPEC vs GUIDE boundary", () => {
    const catalog = loadCatalog(FIXTURE_DIR);
    const md = generateSpecChecklist(catalog);

    expect(md).toContain("Batas Tegas: Dokumen SPEC vs Dokumen `*_GUIDE.md`");
    expect(md).toContain("docs/spec/PROJECT_SPEC.md");
    expect(md).toContain("docs/spec/INGESTION_SPEC.md");
    expect(md).toContain("docs/spec/WAREHOUSE_SPEC.md");
    expect(md).toContain("docs/spec/SERVING_SPEC.md");
    expect(md).toContain("docs/spec/CONSUMPTION_SPEC.md");
    expect(md).toContain("docs/spec/ORCHESTRATION_SPEC.md");
    expect(md).toContain("docs/spec/OBSERVABILITY_SPEC.md");
    expect(md).toContain("Tanpa File `GIT_SPEC.md`");
    expect(md).toContain("Tanpa File `OPS_SPEC.md`");

    // Must never list _core module IDs as discussion options
    expect(md).not.toContain("ingestion/_core");
    expect(md).not.toContain("warehouse/_core");
    expect(md).not.toContain("serving/_core");
    expect(md).not.toContain("observability/_core");
    expect(md).not.toContain("git/_core");
    expect(md).not.toContain("ops/_core");
    expect(md).not.toContain("bridges/conventions/_core");

    // Must include non-core options from fixture
    expect(md).toContain("`ingestion/engine/dlt-mini`");
    expect(md).toContain("`warehouse/paradigm/elt-mini`");
    expect(md).toContain("`mini-de`");
  });
});
