import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { loadCatalog } from "../src/core/catalog.js";
import { resolveSelection } from "../src/core/resolver.js";
import { DOMAINS } from "../src/core/schema.js";
import { validateCatalog } from "../src/core/validator.js";

const PKG_ROOT = join(import.meta.dirname, "..", "..");

describe("full 168-module catalog compatibility matrix", () => {
  const catalog = loadCatalog(PKG_ROOT);

  it("contains exact expected counts and passes full catalog validation with 0 errors and 0 warnings", () => {
    const report = validateCatalog(PKG_ROOT);
    expect(report.ok).toBe(true);
    expect(report.errors).toEqual([]);
    expect(report.warnings).toEqual([]);
    expect(report.moduleCount).toBe(168);
    expect(report.presetCount).toBe(4);
  });

  it("ensures every single module in the 168-module catalog is selectable in a valid combination", () => {
    const helperPrereqs: Record<string, string[]> = {
      "ingestion/cadence/multi-cadence": ["ingestion/topology/modular-monolith"],
      "ingestion/pattern/cdc": ["ingestion/engine/cdc-engine"],
      "warehouse/paradigm/elt": ["warehouse/transform/dbt"],
      "warehouse/paradigm/etl": ["warehouse/transform/python-dataframe"],
      "orchestration/trigger/asset-freshness-driven": ["orchestration/model/asset-based"],
    };

    for (const mod of catalog.modules) {
      const id = mod.frontmatter.id;
      const extras = helperPrereqs[id] ?? [];
      const res = resolveSelection(catalog, {
        activeDomains: DOMAINS,
        selectedModuleIds: [id, ...extras],
      });
      expect(res.ok, `Module ${id} failed to resolve: ${res.errors.map((e) => e.message).join("; ")}`).toBe(
        true,
      );
      expect(res.resolvedIds).toContain(id);
    }
  });

  it("enforces key Data Engineering compatibility & conflict rules", () => {
    // 1. single-app conflicts with multi-cadence
    const r1 = resolveSelection(catalog, {
      activeDomains: ["ingestion"],
      selectedModuleIds: ["ingestion/topology/single-app", "ingestion/cadence/multi-cadence"],
    });
    expect(r1.ok).toBe(false);
    expect(r1.errors.some((e) => e.code === "conflict")).toBe(true);

    // 2. CDC pattern requires CDC-capable engine
    const r2 = resolveSelection(catalog, {
      activeDomains: ["ingestion"],
      selectedModuleIds: ["ingestion/engine/python-custom", "ingestion/pattern/cdc"],
    });
    expect(r2.ok).toBe(false);
    expect(r2.errors.some((e) => e.code === "missing_requirement")).toBe(true);

    // 3. ELT requires SQL push-down transform; ETL requires external compute
    const r3 = resolveSelection(catalog, {
      activeDomains: ["warehouse"],
      selectedModuleIds: ["warehouse/paradigm/elt", "warehouse/transform/python-dataframe"],
    });
    expect(r3.ok).toBe(false);

    const r4 = resolveSelection(catalog, {
      activeDomains: ["warehouse"],
      selectedModuleIds: ["warehouse/paradigm/etl", "warehouse/transform/dbt"],
    });
    expect(r4.ok).toBe(false);

    // 4. open-lakehouse auto-includes object-storage-landing when ingestion is active, skips when inactive
    const r5 = resolveSelection(catalog, {
      activeDomains: ["ingestion", "warehouse"],
      selectedModuleIds: ["warehouse/engine/open-lakehouse"],
    });
    expect(r5.ok).toBe(true);
    expect(r5.autoIncluded).toContain("ingestion/landing/object-storage-landing");

    const r5Conflict = resolveSelection(catalog, {
      activeDomains: ["ingestion", "warehouse"],
      selectedModuleIds: ["warehouse/engine/open-lakehouse", "ingestion/landing/direct-dwh-raw"],
    });
    expect(r5Conflict.ok).toBe(false);
    expect(r5Conflict.errors.some((e) => e.code === "conflict")).toBe(true);

    const r5Partial = resolveSelection(catalog, {
      activeDomains: ["warehouse"],
      selectedModuleIds: ["warehouse/engine/open-lakehouse"],
    });
    expect(r5Partial.ok).toBe(true);
    expect(r5Partial.resolvedIds).not.toContain("ingestion/landing/object-storage-landing");

    // 5. tenant-rls-isolated conflicts with single-tenant, succeeds with multi-tenant or consumption-only
    const r6 = resolveSelection(catalog, {
      activeDomains: ["warehouse", "consumption"],
      selectedModuleIds: ["warehouse/tenancy/single-tenant", "consumption/isolation/tenant-rls-isolated"],
    });
    expect(r6.ok).toBe(false);
    expect(r6.errors.some((e) => e.code === "conflict")).toBe(true);

    const r6Partial = resolveSelection(catalog, {
      activeDomains: ["consumption"],
      selectedModuleIds: ["consumption/isolation/tenant-rls-isolated"],
    });
    expect(r6Partial.ok).toBe(true);

    // 6. lightweight-scheduler conflicts with asset-based, dynamic-fanout, multi-worker-queue, kubernetes
    for (const incompatible of [
      "orchestration/model/asset-based",
      "orchestration/parallelism/dynamic-fanout-partitioned",
      "orchestration/runtime/multi-worker-queue",
      "orchestration/runtime/kubernetes-or-managed",
    ]) {
      const r7 = resolveSelection(catalog, {
        activeDomains: ["orchestration"],
        selectedModuleIds: ["orchestration/engine/lightweight-scheduler", incompatible],
      });
      expect(r7.ok, `Expected conflict with ${incompatible}`).toBe(false);
      expect(r7.errors.some((e) => e.code === "conflict")).toBe(true);
    }

    // 7. asset-freshness-driven requires asset-based
    const r8 = resolveSelection(catalog, {
      activeDomains: ["orchestration"],
      selectedModuleIds: ["orchestration/trigger/asset-freshness-driven"],
    });
    expect(r8.ok).toBe(false);
    expect(r8.errors.some((e) => e.code === "missing_requirement")).toBe(true);

    // 8. per-domain testing and observability single-select conflicts
    const r9 = resolveSelection(catalog, {
      activeDomains: ["warehouse"],
      selectedModuleIds: ["warehouse/testing/light", "warehouse/testing/strict"],
    });
    expect(r9.ok).toBe(false);
    expect(r9.errors.some((e) => e.code === "conflict")).toBe(true);

    const r10 = resolveSelection(catalog, {
      activeDomains: ["observability"],
      selectedModuleIds: [
        "observability/telemetry/logs-only",
        "observability/telemetry/metrics-and-otel",
      ],
    });
    expect(r10.ok).toBe(false);
    expect(r10.errors.some((e) => e.code === "conflict")).toBe(true);
  });
});
