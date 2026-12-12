import { existsSync, readFileSync, readdirSync } from "node:fs";
import { join, resolve } from "node:path";
import yaml from "js-yaml";
import { parseModuleFile, type ParsedModule } from "./parser.js";
import {
  PresetSchema,
  type ModuleDomain,
  type PresetConfig,
} from "./schema.js";

export interface LoadedPreset {
  filePath: string;
  config: PresetConfig;
}

export interface Catalog {
  readonly rootDir: string;
  readonly version: string;
  readonly modules: readonly ParsedModule[];
  readonly presets: readonly LoadedPreset[];
  getModule(id: string): ParsedModule | undefined;
  getModulesByDomain(domain: ModuleDomain): ParsedModule[];
  getGroupsForDomain(domain: ModuleDomain): string[];
  getPreset(id: string): LoadedPreset | undefined;
}

function compareText(a: string, b: string): number {
  return a < b ? -1 : a > b ? 1 : 0;
}

function collectFiles(dir: string, predicate: (filename: string) => boolean): string[] {
  if (!existsSync(dir)) {
    return [];
  }

  const entries = readdirSync(dir, { withFileTypes: true }).sort((a, b) =>
    compareText(a.name, b.name),
  );
  const results: string[] = [];

  for (const entry of entries) {
    const fullPath = join(dir, entry.name);
    if (entry.isDirectory()) {
      results.push(...collectFiles(fullPath, predicate));
    } else if (entry.isFile() && predicate(entry.name)) {
      results.push(fullPath);
    }
  }

  return results;
}

function readCatalogVersion(rootDir: string): string {
  const pkgPath = join(rootDir, "package.json");
  if (!existsSync(pkgPath)) {
    return "0.0.0";
  }
  try {
    const parsed = JSON.parse(readFileSync(pkgPath, "utf8")) as { version?: unknown };
    return typeof parsed.version === "string" && parsed.version.length > 0
      ? parsed.version
      : "0.0.0";
  } catch {
    return "0.0.0";
  }
}

function parsePresetFile(filePath: string): LoadedPreset {
  let raw: unknown;
  try {
    raw = yaml.load(readFileSync(filePath, "utf8"));
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err);
    throw new Error(`Failed to parse YAML preset ${filePath}: ${message}`);
  }

  const result = PresetSchema.safeParse(raw);
  if (!result.success) {
    const details = result.error.issues
      .map((issue) => `${issue.path.join(".") || "(root)"}: ${issue.message}`)
      .join("; ");
    throw new Error(`Invalid preset in ${filePath}: ${details}`);
  }

  return { filePath, config: result.data };
}

export function loadCatalog(rootDir: string): Catalog {
  const resolvedRoot = resolve(rootDir);
  if (!existsSync(resolvedRoot)) {
    throw new Error(`Catalog root does not exist: ${resolvedRoot}`);
  }

  const moduleFiles = collectFiles(join(resolvedRoot, "modules"), (name) => name.endsWith(".md"));
  const presetFiles = collectFiles(
    join(resolvedRoot, "presets"),
    (name) => name.endsWith(".yaml") || name.endsWith(".yml"),
  );

  const moduleMap = new Map<string, ParsedModule>();
  for (const filePath of moduleFiles) {
    const mod = parseModuleFile(filePath);
    const existing = moduleMap.get(mod.frontmatter.id);
    if (existing) {
      throw new Error(
        `Duplicate module ID "${mod.frontmatter.id}" found in:\n  - ${existing.filePath}\n  - ${mod.filePath}`,
      );
    }
    moduleMap.set(mod.frontmatter.id, mod);
  }

  const presetMap = new Map<string, LoadedPreset>();
  for (const filePath of presetFiles) {
    const preset = parsePresetFile(filePath);
    const existing = presetMap.get(preset.config.id);
    if (existing) {
      throw new Error(
        `Duplicate preset ID "${preset.config.id}" found in:\n  - ${existing.filePath}\n  - ${preset.filePath}`,
      );
    }
    presetMap.set(preset.config.id, preset);
  }

  const modules = Array.from(moduleMap.values()).sort((a, b) => {
    const domainCmp = compareText(a.frontmatter.domain, b.frontmatter.domain);
    if (domainCmp !== 0) return domainCmp;
    const orderCmp = a.frontmatter.order - b.frontmatter.order;
    if (orderCmp !== 0) return orderCmp;
    return compareText(a.frontmatter.id, b.frontmatter.id);
  });

  const presets = Array.from(presetMap.values()).sort((a, b) =>
    compareText(a.config.id, b.config.id),
  );

  const version = readCatalogVersion(resolvedRoot);

  return {
    rootDir: resolvedRoot,
    version,
    modules,
    presets,
    getModule(id: string) {
      return moduleMap.get(id);
    },
    getModulesByDomain(domain: ModuleDomain) {
      return modules.filter((mod) => mod.frontmatter.domain === domain);
    },
    getGroupsForDomain(domain: ModuleDomain) {
      const groupMinOrder = new Map<string, number>();
      for (const mod of modules) {
        if (mod.frontmatter.domain !== domain) continue;
        const current = groupMinOrder.get(mod.frontmatter.group);
        if (current === undefined || mod.frontmatter.order < current) {
          groupMinOrder.set(mod.frontmatter.group, mod.frontmatter.order);
        }
      }
      return Array.from(groupMinOrder.entries())
        .sort((a, b) => a[1] - b[1] || compareText(a[0], b[0]))
        .map(([group]) => group);
    },
    getPreset(id: string) {
      return presetMap.get(id);
    },
  };
}
