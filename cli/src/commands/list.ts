import { loadCatalog } from "../core/catalog.js";
import { resolvePackageRoot } from "../core/paths.js";
import {
  MODULE_DOMAINS,
  ModuleDomainSchema,
  type ModuleDomain,
} from "../core/schema.js";
import {
  defaultIO,
  dim,
  error,
  heading,
  subheading,
  type CommandIO,
} from "../ui/format.js";

export interface ListCommandOptions {
  catalogDir?: string;
  domain?: string;
  json?: boolean;
  io?: CommandIO;
}

export function runList(options: ListCommandOptions = {}): number {
  const io = options.io ?? defaultIO;
  let filterDomain: ModuleDomain | undefined;

  if (options.domain !== undefined) {
    const parsed = ModuleDomainSchema.safeParse(options.domain);
    if (!parsed.success) {
      io.stderr(
        error(
          `Invalid domain "${options.domain}". Valid values: ${MODULE_DOMAINS.join(", ")}`,
        ),
      );
      return 1;
    }
    filterDomain = parsed.data;
  }

  const catalog = loadCatalog(
    options.catalogDir ??
      process.env.DATA_PLAYBOOK_CATALOG ??
      resolvePackageRoot(),
  );
  const modules = filterDomain
    ? catalog.getModulesByDomain(filterDomain)
    : catalog.modules;

  if (options.json) {
    const payload = {
      catalogVersion: catalog.version,
      presets: catalog.presets.map((p) => p.config),
      modules: modules.map((m) => ({
        ...m.frontmatter,
        targets: m.fragments.map((f) => f.target),
      })),
    };
    io.stdout(JSON.stringify(payload, null, 2));
    return 0;
  }

  const lines: string[] = [];

  if (!filterDomain) {
    lines.push(heading(`Presets (${catalog.presets.length})`));
    if (catalog.presets.length === 0) {
      lines.push(`  ${dim("(none)")}`);
    } else {
      for (const preset of catalog.presets) {
        const domainList = preset.config.domains.join(", ");
        lines.push(`  • ${subheading(preset.config.id)} - ${preset.config.title}`);
        lines.push(`    ${dim(preset.config.description)} [${domainList}]`);
      }
    }
    lines.push("");
  }

  const targetDomains: readonly ModuleDomain[] = filterDomain ? [filterDomain] : MODULE_DOMAINS;
  lines.push(heading(`Modules (${modules.length})`));

  for (const domain of targetDomains) {
    const domainModules = catalog.getModulesByDomain(domain);
    if (domainModules.length === 0) {
      continue;
    }
    lines.push(`\n${subheading(domain.toUpperCase())}`);
    for (const group of catalog.getGroupsForDomain(domain)) {
      const groupModules = domainModules.filter((m) => m.frontmatter.group === group);
      lines.push(`  [${group}]`);
      for (const mod of groupModules) {
        lines.push(`    • ${mod.frontmatter.id} ${dim(`(${mod.frontmatter.title})`)}`);
      }
    }
  }

  io.stdout(lines.join("\n"));
  return 0;
}
