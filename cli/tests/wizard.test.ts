import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { loadCatalog } from "../src/core/catalog.js";
import { runWizard, type PromptAdapter } from "../src/ui/wizard.js";

const FIXTURE_DIR = join(import.meta.dirname, "fixtures", "catalog");

describe("wizard", () => {
  it("supports preset mode and dynamic compatibility filtering in custom mode", async () => {
    const catalog = loadCatalog(FIXTURE_DIR);
    const CANCEL = Symbol("cancel");

    const presetPrompts: PromptAdapter = {
      intro: () => {},
      outro: () => {},
      note: () => {},
      cancel: () => {},
      isCancel: (v): v is symbol => v === CANCEL,
      select: (async () => "preset:mini-de") as PromptAdapter["select"],
      multiselect: (async () => []) as PromptAdapter["multiselect"],
      text: async () => "docs/guide",
    };

    const presetRes = await runWizard(catalog, { mode: "init", prompts: presetPrompts });
    expect(presetRes?.preset).toBe("mini-de");
    expect(presetRes?.domains).toContain("ingestion");

    const askedMessages: string[] = [];
    const customPrompts: PromptAdapter = {
      intro: () => {},
      outro: () => {},
      note: () => {},
      cancel: () => {},
      isCancel: (v): v is symbol => v === CANCEL,
      select: (async (opts: {
        message: string;
        options: Array<{ value: string; label: string; hint?: string }>;
      }) => {
        askedMessages.push(opts.message);
        if (opts.message.includes("Pilih preset")) return "custom";
        if (opts.message.includes("topology")) return "ingestion/topology/single-mini";
        return opts.options[0]!.value;
      }) as PromptAdapter["select"],
      multiselect: (async (opts: { message: string }) => {
        askedMessages.push(opts.message);
        if (opts.message.includes("Pilih domain")) return ["ingestion"];
        return [];
      }) as PromptAdapter["multiselect"],
      text: async () => "docs/guide",
    };

    const customRes = await runWizard(catalog, { mode: "init", prompts: customPrompts });
    expect(customRes?.domains).toEqual(["ingestion"]);
    // multi-mini cadence should be filtered out after picking single-mini topology
    expect(customRes?.selected).not.toContain("ingestion/cadence/multi-mini");
    expect(askedMessages.some((m) => m.includes("cadence"))).toBe(false);
  });
});
