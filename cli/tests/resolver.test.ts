import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { loadCatalog } from "../src/core/catalog.js";
import { filterCompatibleOptions, resolveSelection } from "../src/core/resolver.js";

const FIXTURE_DIR = join(import.meta.dirname, "fixtures", "catalog");

describe("resolver", () => {
  it("resolves preset with cores, bridge core, and domain-scoped auto_include", () => {
    const catalog = loadCatalog(FIXTURE_DIR);
    const preset = catalog.getPreset("mini-de")!;
    const result = resolveSelection(catalog, {
      activeDomains: preset.config.domains,
      selectedModuleIds: preset.config.modules,
    });

    expect(result.ok).toBe(true);
    expect(result.resolvedIds).toContain("ingestion/_core");
    expect(result.resolvedIds).toContain("warehouse/_core");
    expect(result.resolvedIds).toContain("bridges/conventions/_core");
    expect(result.resolvedIds).toContain("ingestion/landing/obj-mini");
    expect(result.autoIncluded).toContain("ingestion/landing/obj-mini");
  });

  it("skips auto_include when target domain is inactive (partial project)", () => {
    const catalog = loadCatalog(FIXTURE_DIR);
    const result = resolveSelection(catalog, {
      activeDomains: ["warehouse"],
      selectedModuleIds: [
        "warehouse/paradigm/elt-mini",
        "warehouse/transform/dbt-mini",
        "warehouse/engine/lakehouse-mini",
      ],
    });
    expect(result.ok).toBe(true);
    expect(result.resolvedIds).not.toContain("ingestion/landing/obj-mini");
  });

  it("detects conflicts and missing capability requirements", () => {
    const catalog = loadCatalog(FIXTURE_DIR);
    const conflictRes = resolveSelection(catalog, {
      activeDomains: ["ingestion"],
      selectedModuleIds: ["ingestion/topology/single-mini", "ingestion/cadence/multi-mini"],
    });
    expect(conflictRes.ok).toBe(false);
    expect(conflictRes.errors.some((e) => e.code === "conflict")).toBe(true);
    expect(conflictRes.errors.some((e) => e.code === "missing_requirement")).toBe(true);

    const eltNoSql = resolveSelection(catalog, {
      activeDomains: ["warehouse"],
      selectedModuleIds: ["warehouse/paradigm/elt-mini"],
    });
    expect(eltNoSql.ok).toBe(false);
    expect(eltNoSql.errors[0]?.code).toBe("missing_requirement");
  });

  it("filters incompatible options for wizard dynamically", () => {
    const catalog = loadCatalog(FIXTURE_DIR);
    const candidates = catalog
      .getModulesByDomain("ingestion")
      .filter((m) => m.frontmatter.group === "cadence");
    const filtered = filterCompatibleOptions(
      catalog,
      ["ingestion/topology/single-mini"],
      candidates,
      ["ingestion"],
    );
    expect(filtered.compatible).toHaveLength(0);
    expect(filtered.incompatible).toHaveLength(1);
    expect(filtered.incompatible[0]?.module.frontmatter.id).toBe("ingestion/cadence/multi-mini");
  });
});
