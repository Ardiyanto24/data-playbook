import { existsSync, mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, describe, expect, it } from "vitest";
import { runForm } from "../src/commands/form.js";
import { runKickoff } from "../src/commands/kickoff.js";
import { runList } from "../src/commands/list.js";
import { runValidate } from "../src/commands/validate.js";

const FIXTURE_DIR = join(import.meta.dirname, "fixtures", "catalog");
const tempDirs: string[] = [];

function createTempDir(): string {
  const dir = mkdtempSync(join(tmpdir(), "data-playbook-cmd-"));
  tempDirs.push(dir);
  return dir;
}

function captureIO() {
  const out: string[] = [];
  const err: string[] = [];
  return {
    io: {
      stdout: (t: string) => out.push(t),
      stderr: (t: string) => err.push(t),
    },
    out,
    err,
  };
}

afterEach(() => {
  for (const dir of tempDirs.splice(0)) {
    rmSync(dir, { recursive: true, force: true });
  }
});

describe("kickoff, form, list, validate commands", () => {
  it("runs kickoff creating checklist, form, and paired SPEC templates (without GIT/OPS spec)", () => {
    const dir = createTempDir();
    const cap = captureIO();
    const code = runKickoff({
      projectRoot: dir,
      catalogDir: FIXTURE_DIR,
      preset: "mini-de",
      io: cap.io,
    });

    expect(code).toBe(0);
    expect(existsSync(join(dir, "SPEC_CHECKLIST.md"))).toBe(true);
    expect(existsSync(join(dir, "PLAYBOOK_FORM.md"))).toBe(true);
    expect(existsSync(join(dir, "docs/spec/PROJECT_SPEC.md"))).toBe(true);
    expect(existsSync(join(dir, "docs/spec/INGESTION_SPEC.md"))).toBe(true);
    expect(existsSync(join(dir, "docs/spec/WAREHOUSE_SPEC.md"))).toBe(true);
    expect(existsSync(join(dir, "docs/spec/SERVING_SPEC.md"))).toBe(true);
    expect(existsSync(join(dir, "docs/spec/GIT_SPEC.md"))).toBe(false);
    expect(existsSync(join(dir, "docs/spec/OPS_SPEC.md"))).toBe(false);
  });

  it("runs form (md, yaml, web), list, and validate cleanly", () => {
    const dir = createTempDir();
    const cap = captureIO();
    expect(runForm({ projectRoot: dir, catalogDir: FIXTURE_DIR, format: "yaml", io: cap.io })).toBe(0);
    expect(runForm({ projectRoot: dir, catalogDir: FIXTURE_DIR, format: "web", io: cap.io })).toBe(0);
    expect(existsSync(join(dir, "playbook.form.yaml"))).toBe(true);
    expect(existsSync(join(dir, "playbook-form.html"))).toBe(true);

    const listCap = captureIO();
    expect(runList({ catalogDir: FIXTURE_DIR, json: true, io: listCap.io })).toBe(0);
    const listJson = JSON.parse(listCap.out.join("\n")) as { modules: unknown[]; presets: unknown[] };
    expect(listJson.modules).toHaveLength(15);
    expect(listJson.presets).toHaveLength(1);

    const valCap = captureIO();
    expect(runValidate({ catalogDir: FIXTURE_DIR, json: true, io: valCap.io })).toBe(0);
    const valJson = JSON.parse(valCap.out.join("\n")) as { ok: boolean };
    expect(valJson.ok).toBe(true);
  });
});
