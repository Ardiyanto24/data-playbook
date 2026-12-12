import { existsSync, mkdirSync, writeFileSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { loadCatalog } from "../core/catalog.js";
import { generateMarkdownForm } from "../core/form.js";
import { resolvePackageRoot } from "../core/paths.js";
import { DOMAINS, DomainSchema, type Domain } from "../core/schema.js";
import { generateSpecChecklist } from "../core/spec-checklist.js";
import { normalizeSpecDir, writeSpecTemplates } from "../core/spec-templates.js";
import { defaultIO, error, heading, info, success, warn, type CommandIO } from "../ui/format.js";

export interface KickoffCommandOptions {
  outDir?: string;
  preset?: string;
  domains?: string;
  guideOut?: string;
  specDir?: string;
  checklistOnly?: boolean;
  noSpecTemplates?: boolean;
  force?: boolean;
  catalogDir?: string;
  projectRoot?: string;
  io?: CommandIO;
}

function parseKickoffDomains(raw?: string): { domains?: Domain[]; error?: string } {
  if (!raw || raw.trim().length === 0) {
    return {};
  }
  const items = raw
    .split(",")
    .map((s) => s.trim())
    .filter(Boolean);
  const parsedDomains: Domain[] = [];
  for (const item of items) {
    const res = DomainSchema.safeParse(item);
    if (!res.success) {
      return {
        error: `Invalid domain "${item}". Valid domains: ${DOMAINS.join(", ")}`,
      };
    }
    if (!parsedDomains.includes(res.data)) {
      parsedDomains.push(res.data);
    }
  }
  return { domains: parsedDomains };
}

export function runKickoff(options: KickoffCommandOptions = {}): number {
  const io = options.io ?? defaultIO;
  const projectRoot = options.projectRoot ?? process.cwd();
  const catalogDir =
    options.catalogDir ??
    process.env.DATA_PLAYBOOK_CATALOG ??
    resolvePackageRoot();

  const catalog = loadCatalog(catalogDir);
  const targetDir = options.outDir?.trim()
    ? resolve(projectRoot, options.outDir.trim())
    : projectRoot;

  const domainParse = parseKickoffDomains(options.domains);
  if (domainParse.error) {
    io.stderr(error(domainParse.error));
    return 1;
  }

  let activeDomains: Domain[] | undefined = domainParse.domains;
  if (!activeDomains && options.preset) {
    const preset = catalog.getPreset(options.preset);
    if (preset) {
      activeDomains = [...preset.config.domains];
    }
  }

  const checklistPath = join(targetDir, "SPEC_CHECKLIST.md");
  const formPath = join(targetDir, "PLAYBOOK_FORM.md");
  const includeForm = !options.checklistOnly;
  const includeSpecTemplates = !options.checklistOnly && !options.noSpecTemplates;
  const specDir = normalizeSpecDir(options.specDir);

  const existing: string[] = [];
  if (existsSync(checklistPath)) existing.push(checklistPath);
  if (includeForm && existsSync(formPath)) existing.push(formPath);

  if (existing.length > 0 && !options.force) {
    io.stderr(
      error(
        `File kickoff sudah ada: ${existing.join(", ")}. Gunakan --force untuk menimpa atau pilih folder lain lewat --out-dir.`,
      ),
    );
    return 1;
  }

  let checklistContent: string;
  let formContent: string | null = null;
  try {
    checklistContent = generateSpecChecklist(catalog);
    if (includeForm) {
      formContent = generateMarkdownForm(catalog, {
        presetId: options.preset ?? null,
        outDir: options.guideOut,
        specDir,
      });
    }
  } catch (err) {
    io.stderr(error(err instanceof Error ? err.message : String(err)));
    return 1;
  }

  mkdirSync(dirname(checklistPath), { recursive: true });
  writeFileSync(checklistPath, checklistContent, "utf8");

  const lines: string[] = [
    heading("data-playbook kickoff ready"),
    success(`Created ${checklistPath} (catalog v${catalog.version})`),
  ];

  if (includeForm && formContent !== null) {
    writeFileSync(formPath, formContent, "utf8");
    lines.push(success(`Created ${formPath}`));
  }

  if (includeSpecTemplates) {
    const specResult = writeSpecTemplates({
      projectRoot: targetDir,
      specDir,
      outDir: options.guideOut,
      domains: activeDomains,
      force: Boolean(options.force),
    });
    if (specResult.created.length > 0) {
      lines.push(
        success(
          `Created ${specResult.created.length} SPEC template(s) in ${specDir}/ (tanpa GIT_SPEC/OPS_SPEC)`,
        ),
      );
    }
    if (specResult.skipped.length > 0) {
      lines.push(
        info(`Preserved ${specResult.skipped.length} existing SPEC file(s) in ${specDir}/`),
      );
    }
  }

  if (options.force && existing.length > 0) {
    lines.push(warn(`Overwrote ${existing.length} existing file(s) (--force)`));
  }

  const formArg = options.outDir?.trim()
    ? `${options.outDir.trim().replace(/\\/g, "/").replace(/\/+$/, "")}/PLAYBOOK_FORM.md`
    : "PLAYBOOK_FORM.md";

  lines.push(
    "",
    info(
      `Tahap 1: Minta AI membaca SPEC_CHECKLIST.md untuk memandu diskusi & mengisi ${specDir}/PROJECT_SPEC.md beserta pasangan *_SPEC.md.`,
    ),
    info(`Tahap 2: Setelah seluruh keputusan berstatus [Putusan], centang opsi di ${formArg} lalu jalankan:`),
    `  pnpm dlx github:Ardiyanto24/data-playbook init --config ${formArg} --dry-run`,
    `  pnpm dlx github:Ardiyanto24/data-playbook init --config ${formArg}`,
  );

  io.stdout(lines.join("\n"));
  return 0;
}
