import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { loadCatalog } from "../src/core/catalog.js";
import { generateMarkdownForm, generateYamlForm, parseFormConfig } from "../src/core/form.js";
import { generateWebFormHtml } from "../src/core/web-form.js";

const FIXTURE_DIR = join(import.meta.dirname, "fixtures", "catalog");

describe("form & web-form", () => {
  it("round-trips Markdown and YAML forms including specDir and preset", () => {
    const catalog = loadCatalog(FIXTURE_DIR);

    const md = generateMarkdownForm(catalog, {
      presetId: "mini-de",
      outDir: "docs/custom-guide",
      specDir: "docs/custom-spec",
    });
    expect(md).not.toContain("- [ ] `ingestion/_core`");
    const parsedMd = parseFormConfig("PLAYBOOK_FORM.md", md);
    expect(parsedMd.format).toBe("md");
    expect(parsedMd.preset).toBe("mini-de");
    expect(parsedMd.outDir).toBe("docs/custom-guide");
    expect(parsedMd.specDir).toBe("docs/custom-spec");
    expect(parsedMd.domains).toEqual(["ingestion", "warehouse", "serving", "git", "ops"]);
    expect(parsedMd.modules).toContain("ingestion/engine/dlt-mini");

    const yamlText = generateYamlForm(catalog, {
      presetId: "mini-de",
      outDir: "docs/custom-guide",
      specDir: "docs/custom-spec",
    });
    const parsedYaml = parseFormConfig("playbook.form.yaml", yamlText);
    expect(parsedYaml.format).toBe("yaml");
    expect(parsedYaml.preset).toBe("mini-de");
    expect(parsedYaml.outDir).toBe("docs/custom-guide");
    expect(parsedYaml.specDir).toBe("docs/custom-spec");
    expect(parsedYaml.modules).toContain("warehouse/engine/lakehouse-mini");
  });

  it("generates standalone accessible HTML web form free of em dashes and _core checkboxes", () => {
    const catalog = loadCatalog(FIXTURE_DIR);
    const html = generateWebFormHtml(catalog);

    expect(html).toContain('<!DOCTYPE html>');
    expect(html).toContain('<html lang="id"');
    expect(html).toContain("<header");
    expect(html).toContain("<nav");
    expect(html).toContain("<main");
    expect(html).toContain("<footer");
    expect(html).toContain("data-playbook Konfigurator");
    expect(html).toContain("PROJECT_SPEC.md");
    expect(html).not.toContain("—");
    expect(html).toContain("mini-de");

    // Verify embedded inline script has valid JavaScript syntax
    const scriptMatches = Array.from(html.matchAll(/<script>([\s\S]*?)<\/script>/g));
    expect(scriptMatches.length).toBeGreaterThanOrEqual(1);
    for (const match of scriptMatches) {
      expect(() => new Function(match[1]!)).not.toThrow();
    }
  });
});
