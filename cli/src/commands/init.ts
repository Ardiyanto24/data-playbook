import { existsSync, readFileSync } from "node:fs";
import { resolve } from "node:path";
import { loadCatalog } from "../core/catalog.js";
import { compileGuides } from "../core/compiler.js";
import { parseFormConfig } from "../core/form.js";
import {
  normalizeOutDir,
  writeAgentsMd,
  writeGeneratedGuides,
  writeManifest,
} from "../core/generators.js";
import { resolvePackageRoot } from "../core/paths.js";
import { resolveSelection } from "../core/resolver.js";
import { DOMAINS, DomainSchema, type Domain } from "../core/schema.js";
import { normalizeSpecDir } from "../core/spec-templates.js";
import {
  defaultIO,
  error,
  formatResolutionErrors,
  heading,
  info,
  success,
  warn,
  type CommandIO,
} from "../ui/format.js";
import { runWizard, type PromptAdapter } from "../ui/wizard.js";

export interface InitCommandOptions {
  projectRoot?: string;
  catalogDir?: string;
  config?: string;
  preset?: string;
  domains?: string;
  modules?: string;
  out?: string;
  specDir?: string;
  yes?: boolean;
  dryRun?: boolean;
  forceAgents?: boolean;
  io?: CommandIO;
  prompts?: PromptAdapter;
}

export function parseCsv(value?: string): string[] {
  if (!value) {
    return [];
  }
  return value
    .split(",")
    .map((item) => item.trim())
    .filter((item) => item.length > 0);
}

export function parseDomainsCsv(value: string): { domains?: Domain[]; error?: string } {
  const rawItems = parseCsv(value);
  if (rawItems.length === 0) {
    return { error: "At least one domain must be provided." };
  }

  const domains: Domain[] = [];
  for (const item of rawItems) {
    const parsed = DomainSchema.safeParse(item);
    if (!parsed.success) {
      return {
        error: `Invalid domain "${item}". Valid domains: ${DOMAINS.join(", ")}`,
      };
    }
    if (!domains.includes(parsed.data)) {
      domains.push(parsed.data);
    }
  }
  return { domains };
}

export async function runInit(options: InitCommandOptions = {}): Promise<number> {
  const io = options.io ?? defaultIO;
  const projectRoot = options.projectRoot ?? process.cwd();
  const catalogDir =
    options.catalogDir ??
    process.env.DATA_PLAYBOOK_CATALOG ??
    resolvePackageRoot();

  const catalog = loadCatalog(catalogDir);
  const nonInteractive = Boolean(
    options.config || options.yes || options.preset || options.domains || options.modules,
  );

  let activeDomains: Domain[];
  let selectedModules: string[];
  let presetId: string | null = null;
  let outDir = normalizeOutDir(options.out ?? "docs/guide");
  let specDir = normalizeSpecDir(options.specDir ?? "docs/spec");

  if (options.config) {
    const configPath = resolve(projectRoot, options.config);
    if (!existsSync(configPath)) {
      io.stderr(error(`File konfigurasi form tidak ditemukan: ${configPath}`));
      return 1;
    }

    let parsedForm;
    try {
      const rawContent = readFileSync(configPath, "utf8");
      parsedForm = parseFormConfig(configPath, rawContent);
    } catch (err) {
      io.stderr(error(err instanceof Error ? err.message : String(err)));
      return 1;
    }

    if (!options.out && parsedForm.outDir) {
      outDir = normalizeOutDir(parsedForm.outDir);
    }
    if (!options.specDir && parsedForm.specDir) {
      specDir = normalizeSpecDir(parsedForm.specDir);
    }

    if (parsedForm.preset && parsedForm.modules.length === 0) {
      const preset = catalog.getPreset(parsedForm.preset);
      if (!preset) {
        const available = catalog.presets.map((p) => p.config.id).join(", ") || "(none)";
        io.stderr(
          error(
            `Unknown preset "${parsedForm.preset}" in ${options.config}. Available presets: ${available}`,
          ),
        );
        return 1;
      }
      presetId = preset.config.id;
      activeDomains =
        parsedForm.domains.length > 0 ? [...parsedForm.domains] : [...preset.config.domains];
      selectedModules = [...preset.config.modules];
    } else {
      activeDomains = [...parsedForm.domains];
      selectedModules = [...parsedForm.modules];

      if (parsedForm.preset) {
        const preset = catalog.getPreset(parsedForm.preset);
        if (preset) {
          if (activeDomains.length === 0) {
            activeDomains = [...preset.config.domains];
          }
          const sameDomains =
            preset.config.domains.length === activeDomains.length &&
            preset.config.domains.every((d) => activeDomains.includes(d));
          const sameMods =
            preset.config.modules.length === selectedModules.length &&
            preset.config.modules.every((m) => selectedModules.includes(m));
          presetId = sameDomains && sameMods ? preset.config.id : null;
        }
      }
    }

    if (options.domains) {
      const parsed = parseDomainsCsv(options.domains);
      if (parsed.error || !parsed.domains) {
        io.stderr(error(parsed.error ?? "Invalid domains"));
        return 1;
      }
      activeDomains = parsed.domains;
    }
    if (options.modules) {
      selectedModules = Array.from(new Set([...selectedModules, ...parseCsv(options.modules)]));
      presetId = null;
    }
  } else if (nonInteractive) {
    if (options.preset) {
      const preset = catalog.getPreset(options.preset);
      if (!preset) {
        const available = catalog.presets.map((p) => p.config.id).join(", ") || "(none)";
        io.stderr(error(`Unknown preset "${options.preset}". Available presets: ${available}`));
        return 1;
      }
      presetId = preset.config.id;
      activeDomains = [...preset.config.domains];
      selectedModules = [...preset.config.modules];

      if (options.domains) {
        const parsed = parseDomainsCsv(options.domains);
        if (parsed.error || !parsed.domains) {
          io.stderr(error(parsed.error ?? "Invalid domains"));
          return 1;
        }
        activeDomains = parsed.domains;
      }
      if (options.modules) {
        selectedModules = Array.from(new Set([...selectedModules, ...parseCsv(options.modules)]));
      }
    } else if (options.domains) {
      const parsed = parseDomainsCsv(options.domains);
      if (parsed.error || !parsed.domains) {
        io.stderr(error(parsed.error ?? "Invalid domains"));
        return 1;
      }
      activeDomains = parsed.domains;
      selectedModules = parseCsv(options.modules);
    } else {
      io.stderr(
        error(
          "Non-interactive init requires --config <file>, --preset <id>, or --domains <csv> (with optional --modules <csv>).",
        ),
      );
      return 1;
    }
  } else {
    const wizardResult = await runWizard(catalog, {
      mode: "init",
      defaultOutDir: outDir,
      defaultSpecDir: specDir,
      prompts: options.prompts,
    });
    if (!wizardResult) {
      return 1;
    }
    activeDomains = wizardResult.domains;
    selectedModules = wizardResult.selected;
    presetId = wizardResult.preset;
    outDir = normalizeOutDir(wizardResult.outDir);
    specDir = normalizeSpecDir(wizardResult.specDir);
  }

  const resolved = resolveSelection(catalog, {
    activeDomains,
    selectedModuleIds: selectedModules,
  });

  if (!resolved.ok) {
    io.stderr(
      [error("Failed to resolve module selection:"), formatResolutionErrors(resolved.errors)].join(
        "\n",
      ),
    );
    return 1;
  }

  const compiled = compileGuides({
    resolved,
    catalogVersion: catalog.version,
    presetId,
    specDir,
  });

  if (options.dryRun) {
    const coreIds = resolved.resolvedIds.filter((id) => id.endsWith("/_core"));
    const coreSet = new Set(coreIds);
    const autoOnlyIds = resolved.autoIncluded.filter((id) => !coreSet.has(id));
    const autoSet = new Set(autoOnlyIds);

    const previewLines: string[] = [
      heading("data-playbook init --dry-run (pratinjau)"),
      success(
        `Kombinasi valid: ${resolved.activeDomains.length} domain aktif, ${resolved.resolvedIds.length} modul total (${resolved.selected.length} dipilih, ${coreIds.length} core, ${autoOnlyIds.length} auto-include)`,
      ),
      info(`Output GUIDE: ${outDir}/ | Pasangan SPEC: ${specDir}/ | Preset: ${presetId ?? "custom"}`),
      "",
      "File yang akan dibuat:",
      ...compiled.map((g) => `  - ${outDir}/${g.filename}`),
      "  - .guides.json",
      "  - AGENTS.md (hanya jika belum ada)",
      "",
      "Modul aktif:",
      ...resolved.resolvedIds.map((id) => {
        const tag = coreSet.has(id) ? " [core]" : autoSet.has(id) ? " [auto]" : "";
        return `  - ${id}${tag}`;
      }),
      "",
      info("Dry run selesai: tidak ada file yang ditulis."),
    ];
    io.stdout(previewLines.join("\n"));
    return 0;
  }

  const writeResult = writeGeneratedGuides(projectRoot, outDir, compiled);
  const manifestPath = writeManifest(projectRoot, {
    schemaVersion: 1,
    catalogVersion: catalog.version,
    outDir,
    specDir,
    domains: resolved.activeDomains,
    preset: presetId,
    selected: resolved.selected,
    resolved: resolved.resolvedIds,
  });

  const agentsResult = writeAgentsMd(projectRoot, {
    outDir,
    specDir,
    domains: resolved.activeDomains,
    catalogVersion: catalog.version,
    force: Boolean(options.forceAgents),
  });

  const lines: string[] = [
    heading("data-playbook init complete"),
    success(
      `Generated ${compiled.length} guide(s) in ${outDir}/ (${writeResult.written.length} written, ${writeResult.unchanged.length} unchanged)`,
    ),
    success(`Manifest written: ${manifestPath}`),
  ];

  if (agentsResult.status === "created") {
    lines.push(success(`Created ${agentsResult.path}`));
  } else if (agentsResult.status === "overwritten") {
    lines.push(warn(`Overwrote ${agentsResult.path} (--force-agents)`));
  } else {
    lines.push(info(`Preserved existing ${agentsResult.path} (use --force-agents to overwrite)`));
  }

  io.stdout(lines.join("\n"));
  return 0;
}
