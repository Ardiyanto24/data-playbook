import { loadCatalog } from "../core/catalog.js";
import { compileGuides } from "../core/compiler.js";
import {
  MANIFEST_FILENAME,
  readManifest,
  writeGeneratedGuides,
  writeManifest,
} from "../core/generators.js";
import { resolvePackageRoot } from "../core/paths.js";
import { resolveSelection } from "../core/resolver.js";
import {
  defaultIO,
  error,
  formatResolutionErrors,
  heading,
  info,
  success,
  type CommandIO,
} from "../ui/format.js";

export interface UpdateCommandOptions {
  projectRoot?: string;
  catalogDir?: string;
  io?: CommandIO;
}

export function runUpdate(options: UpdateCommandOptions = {}): number {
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
  const resolved = resolveSelection(catalog, {
    activeDomains: manifest.domains,
    selectedModuleIds: manifest.selected,
  });

  if (!resolved.ok) {
    io.stderr(
      [
        error("Failed to resolve selection from .guides.json:"),
        formatResolutionErrors(resolved.errors),
      ].join("\n"),
    );
    return 1;
  }

  const compiled = compileGuides({
    resolved,
    catalogVersion: catalog.version,
    presetId: manifest.preset,
    specDir: manifest.specDir,
  });

  const writeResult = writeGeneratedGuides(projectRoot, manifest.outDir, compiled);
  const manifestPath = writeManifest(projectRoot, {
    ...manifest,
    catalogVersion: catalog.version,
    domains: resolved.activeDomains,
    resolved: resolved.resolvedIds,
  });

  io.stdout(
    [
      heading("data-playbook update complete"),
      success(
        `Re-compiled ${compiled.length} guide(s) in ${manifest.outDir}/ (${writeResult.written.length} updated, ${writeResult.unchanged.length} unchanged)`,
      ),
      success(`Manifest updated: ${manifestPath} (catalog v${catalog.version})`),
      info(`AGENTS.md and ${manifest.specDir}/ were not modified.`),
    ].join("\n"),
  );

  return 0;
}
