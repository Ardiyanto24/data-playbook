import { mkdirSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { loadCatalog } from "../core/catalog.js";
import { generateMarkdownForm, generateYamlForm } from "../core/form.js";
import { resolvePackageRoot } from "../core/paths.js";
import { generateSpecChecklist } from "../core/spec-checklist.js";
import { generateWebFormHtml } from "../core/web-form.js";

const root = resolvePackageRoot();
const catalog = loadCatalog(root);

const outputs: Array<{ relPath: string; content: string }> = [
  { relPath: "SPEC_CHECKLIST.md", content: generateSpecChecklist(catalog) },
  { relPath: "PLAYBOOK_FORM.md", content: generateMarkdownForm(catalog) },
  { relPath: "playbook.form.yaml", content: generateYamlForm(catalog) },
  { relPath: "docs/index.html", content: generateWebFormHtml(catalog) },
];

for (const item of outputs) {
  const abs = join(root, item.relPath);
  mkdirSync(dirname(abs), { recursive: true });
  writeFileSync(abs, item.content.replace(/\r\n/g, "\n"), "utf8");
  process.stdout.write(`Generated ${item.relPath} (catalog v${catalog.version})\n`);
}
