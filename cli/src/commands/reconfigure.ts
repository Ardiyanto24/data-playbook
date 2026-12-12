import { loadCatalog } from "../core/catalog.js";
import { compileGuides } from "../core/compiler.js";
import {
  MANIFEST_FILENAME,
  normalizeOutDir,
  readManifest,
  writeGeneratedGuides,
  writeManifest,
} from "../core/generators.js";
import { resolvePackageRoot } from "../core/paths.js";
import { resolveSelection } from "../core/resolver.js";
import { DOMAINS, type Domain } from "../core/schema.js";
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
import { parseCsv, parseDomainsCsv } from "./init.js";

export interface ReconfigureCommandOptions {
  projectRoot?: string;
  catalogDir?: string;
  add?: string;
  remove?: string;
  domains?: string;
  out?: string;
  yes?: boolean;
  io?: CommandIO;
  prompts?: PromptAdapter;
}

export async function runReconfigure(options: ReconfigureCommandOptions = {}): Promise<number> {
  const io = options.io ?? defaultIO;
  const projectRoot = options.projectRoot ?? process.cwd();
  const catalogDir =
    options.catalogDir ??
    process.env.DATA_PLAYBOOK_CATALOG ??
    resolvePackageRoot();

  let manifest;
  try {
    manifest = readManifest(projectRoot);
  } catch (err) {
    io.stderr(error(err instanceof Error ? err.message : String(err)));
    return 1;
  }

  if (!manifest) {
    io.stderr(
      error(
        `No ${MANIFEST_FILENAME} found in ${projectRoot}. Run "data-playbook init" first to initialize this project.`,
      ),
    );
    return 1;
  }

  const catalog = loadCatalog(catalogDir);
  const nonInteractive = Boolean(
    options.yes || options.add || options.remove || options.domains || options.out,
  );

  let nextDomains: Domain[] = [...manifest.domains];
  let nextSelected: string[] = [...manifest.selected];
  let nextOutDir = manifest.outDir;
  let nextPreset: string | null = manifest.preset;

  if (nonInteractive) {
    if (options.domains) {
      const parsed = parseDomainsCsv(options.domains);
      if (parsed.error || !parsed.domains) {
        io.stderr(error(parsed.error ?? "Invalid domains"));
        return 1;
      }
      nextDomains = parsed.domains;
      const activeSet = new Set<Domain>(nextDomains);
      nextSelected = nextSelected.filter((id) => {
        const mod = catalog.getModule(id);
        return !mod || mod.frontmatter.domain === "bridge" || activeSet.has(mod.frontmatter.domain);
      });
      nextPreset = null;
    }

    const toRemove = new Set(parseCsv(options.remove));
    if (toRemove.size > 0) {
      nextSelected = nextSelected.filter((id) => !toRemove.has(id));
      nextPreset = null;
    }

    const toAdd = parseCsv(options.add);
    if (toAdd.length > 0) {
      nextSelected = Array.from(new Set([...nextSelected, ...toAdd]));
      nextPreset = null;
    }

    if (options.out) {
      nextOutDir = normalizeOutDir(options.out);
    }
  } else {
    const wizardResult = await runWizard(catalog, {
      mode: "reconfigure",
      initialSelection: {
        domains: manifest.domains,
        preset: manifest.preset,
        selected: manifest.selected,
        outDir: manifest.outDir,
        specDir: manifest.specDir,
      },
      prompts: options.prompts,
    });
    if (!wizardResult) {
      return 1;
    }
    nextDomains = wizardResult.domains;
    nextSelected = wizardResult.selected;
    nextOutDir = normalizeOutDir(wizardResult.outDir);
    nextPreset = wizardResult.preset;
  }

  const resolved = resolveSelection(catalog, {
    activeDomains: nextDomains,
    selectedModuleIds: nextSelected,
  });

  if (!resolved.ok) {
    io.stderr(
      [
        error("Failed to resolve updated configuration:"),
        formatResolutionErrors(resolved.errors),
      ].join("\n"),
    );
    return 1;
  }

  const compiled = compileGuides({
    resolved,
    catalogVersion: catalog.version,
    presetId: nextPreset,
    specDir: manifest.specDir,
  });

  const writeResult = writeGeneratedGuides(projectRoot, nextOutDir, compiled);
  const manifestPath = writeManifest(projectRoot, {
    schemaVersion: 1,
    catalogVersion: catalog.version,
    outDir: nextOutDir,
    specDir: manifest.specDir,
    domains: resolved.activeDomains,
    preset: nextPreset,
    selected: resolved.selected,
    resolved: resolved.resolvedIds,
  });

  const prevDomainKey = DOMAINS.filter((d) => manifest.domains.includes(d)).join(",");
  const nextDomainKey = DOMAINS.filter((d) => resolved.activeDomains.includes(d)).join(",");
  const domainsChanged = prevDomainKey !== nextDomainKey;
  const outDirChanged = normalizeOutDir(manifest.outDir) !== nextOutDir;

  const lines: string[] = [
    heading("data-playbook reconfigure complete"),
    success(
      `Compiled ${compiled.length} guide(s) in ${nextOutDir}/ (${writeResult.written.length} updated, ${writeResult.unchanged.length} unchanged)`,
    ),
    success(`Manifest updated: ${manifestPath}`),
    info(`AGENTS.md and ${manifest.specDir}/ were not modified.`),
  ];

  if (domainsChanged || outDirChanged) {
    lines.push(
      warn(
        `Active domains or output folder changed (${nextDomains.join(", ")} -> ${nextOutDir}/). Please update the routing table in AGENTS.md manually if needed.`,
      ),
    );
  }

  io.stdout(lines.join("\n"));
  return 0;
}
