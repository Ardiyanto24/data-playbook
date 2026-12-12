import { existsSync, mkdirSync, writeFileSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { loadCatalog } from "../core/catalog.js";
import { generateMarkdownForm, generateYamlForm } from "../core/form.js";
import { resolvePackageRoot } from "../core/paths.js";
import { generateWebFormHtml } from "../core/web-form.js";
import { defaultIO, error, heading, info, success, type CommandIO } from "../ui/format.js";

export type FormFormat = "md" | "yaml" | "web";

export interface FormCommandOptions {
  format?: string;
  preset?: string;
  out?: string;
  guideOut?: string;
  specDir?: string;
  force?: boolean;
  catalogDir?: string;
  projectRoot?: string;
  io?: CommandIO;
}

const DEFAULT_FILENAMES: Readonly<Record<FormFormat, string>> = {
  md: "PLAYBOOK_FORM.md",
  yaml: "playbook.form.yaml",
  web: "playbook-form.html",
};

function parseFormat(raw?: string): FormFormat | null {
  const normalized = (raw ?? "md").trim().toLowerCase();
  if (normalized === "md" || normalized === "markdown") return "md";
  if (normalized === "yaml" || normalized === "yml") return "yaml";
  if (normalized === "web" || normalized === "html") return "web";
  return null;
}

export function runForm(options: FormCommandOptions = {}): number {
  const io = options.io ?? defaultIO;
  const projectRoot = options.projectRoot ?? process.cwd();
  const format = parseFormat(options.format);

  if (!format) {
    io.stderr(
      error(`Format form tidak dikenal "${options.format}". Gunakan salah satu: md, yaml, web.`),
    );
    return 1;
  }

  const catalogDir =
    options.catalogDir ??
    process.env.DATA_PLAYBOOK_CATALOG ??
    resolvePackageRoot();

  const catalog = loadCatalog(catalogDir);
  const targetRel = options.out?.trim() || DEFAULT_FILENAMES[format];
  const targetPath = resolve(projectRoot, targetRel);

  if (existsSync(targetPath) && !options.force) {
    io.stderr(
      error(
        `File ${targetRel} sudah ada. Gunakan --force untuk menimpa atau tentukan path lain lewat --out.`,
      ),
    );
    return 1;
  }

  let content: string;
  try {
    if (format === "md") {
      content = generateMarkdownForm(catalog, {
        presetId: options.preset ?? null,
        outDir: options.guideOut,
        specDir: options.specDir,
      });
    } else if (format === "yaml") {
      content = generateYamlForm(catalog, {
        presetId: options.preset ?? null,
        outDir: options.guideOut,
        specDir: options.specDir,
      });
    } else {
      content = generateWebFormHtml(catalog);
    }
  } catch (err) {
    io.stderr(error(err instanceof Error ? err.message : String(err)));
    return 1;
  }

  mkdirSync(dirname(targetPath), { recursive: true });
  writeFileSync(targetPath, content, "utf8");

  const lines: string[] = [
    heading("data-playbook form created"),
    success(`Written ${targetPath} (${format.toUpperCase()}, catalog v${catalog.version})`),
  ];

  if (format === "web") {
    lines.push(info(`Buka ${targetRel} di browser untuk memilih kombinasi aturan secara visual.`));
  } else {
    lines.push(
      info(`Diskusikan & isi opsi di ${targetRel}, lalu pratinjau dengan:`),
      `  pnpm dlx github:Ardiyanto24/data-playbook init --config ${targetRel} --dry-run`,
    );
  }

  io.stdout(lines.join("\n"));
  return 0;
}
