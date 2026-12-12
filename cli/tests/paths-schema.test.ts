import { existsSync } from "node:fs";
import { describe, expect, it } from "vitest";
import {
  DOMAIN_META,
  GROUP_META,
  formatRequirementLabel,
  getPairedSpecFile,
  isMultiSelectGroup,
} from "../src/core/groups.js";
import { getPackagePaths, resolvePackageRoot } from "../src/core/paths.js";
import {
  DOMAINS,
  GuidesManifestSchema,
  ModuleFrontmatterSchema,
  PresetSchema,
  SPEC_DOMAINS,
  getGuideFilename,
  getSpecFilename,
  isSpecDomain,
} from "../src/core/schema.js";

describe("paths", () => {
  it("resolves data-playbook package root independently of cwd", () => {
    const root = resolvePackageRoot();
    const paths = getPackagePaths(root);
    expect(existsSync(paths.packageJsonPath)).toBe(true);
    expect(paths.specTemplatesDir.endsWith("spec")).toBe(true);
  });
});

describe("schema & groups", () => {
  it("defines 8 domains and 6 paired spec domains (excluding git and ops)", () => {
    expect(DOMAINS).toEqual([
      "ingestion",
      "warehouse",
      "serving",
      "consumption",
      "orchestration",
      "observability",
      "git",
      "ops",
    ]);
    expect(SPEC_DOMAINS).toEqual([
      "ingestion",
      "warehouse",
      "serving",
      "consumption",
      "orchestration",
      "observability",
    ]);
    expect(isSpecDomain("ingestion")).toBe(true);
    expect(isSpecDomain("observability")).toBe(true);
    expect(isSpecDomain("git")).toBe(false);
    expect(isSpecDomain("ops")).toBe(false);
    expect(getGuideFilename("observability")).toBe("OBSERVABILITY_GUIDE.md");
    expect(getSpecFilename("observability")).toBe("OBSERVABILITY_SPEC.md");
    expect(getPairedSpecFile("git")).toBeNull();
    expect(getPairedSpecFile("ops")).toBeNull();
    expect(DOMAIN_META.git.specFile).toBeNull();
    expect(DOMAIN_META.ops.specFile).toBeNull();
  });

  it("marks expected multi-select and single-select groups accurately", () => {
    expect(isMultiSelectGroup("ingestion", "engine")).toBe(true);
    expect(isMultiSelectGroup("ingestion", "testing")).toBe(false);
    expect(isMultiSelectGroup("warehouse", "testing")).toBe(false);
    expect(isMultiSelectGroup("serving", "testing")).toBe(false);
    expect(isMultiSelectGroup("consumption", "testing")).toBe(false);
    expect(isMultiSelectGroup("orchestration", "testing")).toBe(false);
    expect(isMultiSelectGroup("observability", "data-signals")).toBe(true);
    expect(isMultiSelectGroup("observability", "telemetry")).toBe(false);
    expect(GROUP_META["ops/observability"]).toBeUndefined();
    expect(GROUP_META["orchestration/sla"]).toBeUndefined();
    expect(Object.keys(GROUP_META).length).toBeGreaterThanOrEqual(45);
    expect(formatRequirementLabel("ingest:cdc-capable")).toContain("CDC");
  });

  it("validates module frontmatter, preset, and manifest schemas", () => {
    const fm = ModuleFrontmatterSchema.parse({
      id: "ingestion/engine/dlt",
      domain: "ingestion",
      group: "engine",
      title: "dlt",
      description: "Pythonic EL",
      order: 20,
      provides: ["ingest:python"],
    });
    expect(fm.requires).toEqual([]);
    expect(fm.conflicts).toEqual([]);

    const preset = PresetSchema.parse({
      id: "mini-de",
      title: "Mini DE",
      description: "Test preset",
      domains: ["ingestion", "warehouse"],
      modules: ["ingestion/engine/dlt"],
    });
    expect(preset.domains).toHaveLength(2);

    const manifest = GuidesManifestSchema.parse({
      schemaVersion: 1,
      catalogVersion: "1.0.0",
      outDir: "docs/guide",
      domains: ["ingestion", "git"],
      preset: null,
      selected: ["ingestion/engine/dlt"],
      resolved: ["ingestion/_core", "ingestion/engine/dlt", "git/_core"],
    });
    expect(manifest.specDir).toBe("docs/spec");
  });
});
