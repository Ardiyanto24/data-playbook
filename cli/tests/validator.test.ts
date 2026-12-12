import { cpSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, describe, expect, it } from "vitest";
import { validateCatalog } from "../src/core/validator.js";

const FIXTURE_DIR = join(import.meta.dirname, "fixtures", "catalog");
const tempDirs: string[] = [];

function cloneFixture(): string {
  const dir = mkdtempSync(join(tmpdir(), "data-playbook-val-"));
  tempDirs.push(dir);
  cpSync(FIXTURE_DIR, dir, { recursive: true });
  return dir;
}

afterEach(() => {
  for (const dir of tempDirs.splice(0)) {
    rmSync(dir, { recursive: true, force: true });
  }
});

describe("validator", () => {
  it("passes cleanly on valid fixture catalog", () => {
    const report = validateCatalog(FIXTURE_DIR);
    expect(report.ok).toBe(true);
    expect(report.errors).toEqual([]);
    expect(report.moduleCount).toBe(15);
    expect(report.presetCount).toBe(1);
  });

  it("detects context leakage and asymmetric conflicts", () => {
    const dir = cloneFixture();
    writeFileSync(
      join(dir, "modules/ingestion/engine/leak.md"),
      `---
id: ingestion/engine/leak
domain: ingestion
group: engine
title: Leak Test
description: Contains leaked name
order: 99
conflicts:
  - ingestion/engine/dlt-mini
---

## Contoh Buruk
Jangan sebut tiktok_shop di modul generik.

<!-- checklist -->
- [ ] Cek 1
- [ ] Cek 2
`,
      "utf8",
    );

    const report = validateCatalog(dir);
    expect(report.ok).toBe(false);
    expect(report.errors.some((e) => e.code === "context_leakage")).toBe(true);
    expect(report.errors.some((e) => e.code === "asymmetric_conflict")).toBe(true);
  });

  it("scans data-playbook templates cleanly with zero leakage errors", () => {
    const pkgRoot = join(import.meta.dirname, "..", "..");
    const report = validateCatalog(pkgRoot);
    expect(report.errors.filter((e) => e.code === "context_leakage")).toEqual([]);
  });
});
