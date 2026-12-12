import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { loadCatalog } from "../src/core/catalog.js";

const FIXTURE_DIR = join(import.meta.dirname, "fixtures", "catalog");

describe("catalog", () => {
  it("loads fixture modules and presets deterministically", () => {
    const catalog = loadCatalog(FIXTURE_DIR);
    expect(catalog.modules).toHaveLength(15);
    expect(catalog.presets).toHaveLength(1);
    expect(catalog.getPreset("mini-de")?.config.domains).toEqual([
      "ingestion",
      "warehouse",
      "serving",
      "git",
      "ops",
    ]);
    expect(catalog.getGroupsForDomain("ingestion")).toEqual([
      "_core",
      "engine",
      "topology",
      "cadence",
      "landing",
    ]);
  });
});
