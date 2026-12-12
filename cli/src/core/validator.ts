import { existsSync, readFileSync, readdirSync } from "node:fs";
import { join, resolve } from "node:path";
import yaml from "js-yaml";
import type { Catalog, LoadedPreset } from "./catalog.js";
import { parseModuleFile, type ParsedModule } from "./parser.js";
import { resolveSelection } from "./resolver.js";
import { PresetSchema, type ModuleDomain } from "./schema.js";

export interface ValidationIssue {
  severity: "error" | "warning";
  code: string;
  filePath: string;
  message: string;
}

export interface ValidationReport {
  ok: boolean;
  rootDir: string;
  moduleCount: number;
  presetCount: number;
  errors: ValidationIssue[];
  warnings: ValidationIssue[];
}

export const CONTEXT_LEAK_PATTERNS: ReadonlyArray<{ label: string; regex: RegExp }> = [
  { label: "tiktok_shop", regex: /tiktok_shop/i },
  { label: "tiktok shop", regex: /tiktok\s+shop/i },
  { label: "shopee", regex: /\bshopee\b/i },
  { label: "tokopedia", regex: /\btokopedia\b/i },
  { label: "@tryout/", regex: /@tryout\//i },
  { label: "siswa@tryout", regex: /siswa@tryout/i },
  { label: "tryout", regex: /\btryout\b/i },
  { label: "biru-langit", regex: /biru-langit/i },
  { label: "biru langit", regex: /biru\s+langit/i },
  { label: "guru.domain.com", regex: /guru\.domain\.com/i },
  { label: "midtrans", regex: /\bmidtrans\b/i },
  { label: "paket emas", regex: /paket\s+emas/i },
];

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

function scanContextLeakage(filePath: string, errors: ValidationIssue[]): void {
  const lines = readFileSync(filePath, "utf8").replace(/\r\n/g, "\n").split("\n");
  for (let i = 0; i < lines.length; i++) {
    const line = lines[i]!;
    for (const pattern of CONTEXT_LEAK_PATTERNS) {
      if (pattern.regex.test(line)) {
        errors.push({
          severity: "error",
          code: "context_leakage",
          filePath,
          message: `Line ${i + 1}: forbidden project-specific keyword "${pattern.label}" detected`,
        });
      }
    }
  }
}

export function validateCatalog(rootDir: string): ValidationReport {
  const resolvedRoot = resolve(rootDir);
  const errors: ValidationIssue[] = [];
  const warnings: ValidationIssue[] = [];

  if (!existsSync(resolvedRoot)) {
    errors.push({
      severity: "error",
      code: "missing_root",
      filePath: resolvedRoot,
      message: `Catalog root directory does not exist: ${resolvedRoot}`,
    });
    return {
      ok: false,
      rootDir: resolvedRoot,
      moduleCount: 0,
      presetCount: 0,
      errors,
      warnings,
    };
  }

  const moduleFiles = collectFiles(join(resolvedRoot, "modules"), (name) => name.endsWith(".md"));
  const presetFiles = collectFiles(
    join(resolvedRoot, "presets"),
    (name) => name.endsWith(".yaml") || name.endsWith(".yml"),
  );
  const templateFiles = collectFiles(
    join(resolvedRoot, "templates"),
    (name) => name.endsWith(".tmpl") || name.endsWith(".md"),
  );

  for (const templateFile of templateFiles) {
    scanContextLeakage(templateFile, errors);
  }

  // 1. Parse modules resiliently + scan leakage + check checklist count
  const moduleMap = new Map<string, ParsedModule>();
  for (const filePath of moduleFiles) {
    scanContextLeakage(filePath, errors);
    try {
      const mod = parseModuleFile(filePath);
      const existing = moduleMap.get(mod.frontmatter.id);
      if (existing) {
        errors.push({
          severity: "error",
          code: "duplicate_module_id",
          filePath,
          message: `Duplicate module ID "${mod.frontmatter.id}" (also defined in ${existing.filePath})`,
        });
        continue;
      }
      moduleMap.set(mod.frontmatter.id, mod);

      for (const fragment of mod.fragments) {
        if (fragment.checklist.length === 0) {
          errors.push({
            severity: "error",
            code: "empty_checklist",
            filePath,
            message: `Module "${mod.frontmatter.id}" (target: ${fragment.target}) has no checklist items`,
          });
        } else if (fragment.checklist.length < 2) {
          warnings.push({
            severity: "warning",
            code: "short_checklist",
            filePath,
            message: `Module "${mod.frontmatter.id}" (target: ${fragment.target}) has fewer than 2 checklist items`,
          });
        }
      }
    } catch (err) {
      errors.push({
        severity: "error",
        code: "invalid_module",
        filePath,
        message: err instanceof Error ? err.message : String(err),
      });
    }
  }

  // 2. Parse presets resiliently + scan leakage
  const presetMap = new Map<string, LoadedPreset>();
  for (const filePath of presetFiles) {
    scanContextLeakage(filePath, errors);
    try {
      const raw = yaml.load(readFileSync(filePath, "utf8"));
      const parsed = PresetSchema.safeParse(raw);
      if (!parsed.success) {
        const details = parsed.error.issues
          .map((issue) => `${issue.path.join(".") || "(root)"}: ${issue.message}`)
          .join("; ");
        errors.push({
          severity: "error",
          code: "invalid_preset",
          filePath,
          message: `Invalid preset schema: ${details}`,
        });
        continue;
      }
      const existing = presetMap.get(parsed.data.id);
      if (existing) {
        errors.push({
          severity: "error",
          code: "duplicate_preset_id",
          filePath,
          message: `Duplicate preset ID "${parsed.data.id}" (also defined in ${existing.filePath})`,
        });
        continue;
      }
      presetMap.set(parsed.data.id, { filePath, config: parsed.data });
    } catch (err) {
      errors.push({
        severity: "error",
        code: "invalid_preset",
        filePath,
        message: err instanceof Error ? err.message : String(err),
      });
    }
  }

  const modules = Array.from(moduleMap.values());
  const presets = Array.from(presetMap.values());

  // 3. Verify _core presence for every domain represented in modules/
  const representedDomains = new Set<ModuleDomain>(modules.map((m) => m.frontmatter.domain));
  for (const domain of representedDomains) {
    const coreId = domain === "bridge" ? "bridges/conventions/_core" : `${domain}/_core`;
    if (!moduleMap.has(coreId)) {
      errors.push({
        severity: "error",
        code: "missing_core",
        filePath: join(resolvedRoot, "modules"),
        message: `Missing required core module "${coreId}" for domain "${domain}"`,
      });
    }
  }

  // 4. Verify referential integrity & conflict symmetry
  const knownRefs = new Set<string>();
  for (const mod of modules) {
    knownRefs.add(mod.frontmatter.id);
    for (const cap of mod.frontmatter.provides) {
      knownRefs.add(cap);
    }
  }

  for (const mod of modules) {
    for (const req of mod.frontmatter.requires) {
      if (!knownRefs.has(req)) {
        errors.push({
          severity: "error",
          code: "broken_reference",
          filePath: mod.filePath,
          message: `Module "${mod.frontmatter.id}" requires unknown module or capability "${req}"`,
        });
      }
    }
    for (const conflict of mod.frontmatter.conflicts) {
      if (!knownRefs.has(conflict)) {
        errors.push({
          severity: "error",
          code: "broken_reference",
          filePath: mod.filePath,
          message: `Module "${mod.frontmatter.id}" conflicts with unknown module or capability "${conflict}"`,
        });
        continue;
      }
      const targetMod = moduleMap.get(conflict);
      if (targetMod) {
        const modTokens = new Set([mod.frontmatter.id, ...mod.frontmatter.provides]);
        const hasReciprocal = targetMod.frontmatter.conflicts.some((c) => modTokens.has(c));
        if (!hasReciprocal) {
          errors.push({
            severity: "error",
            code: "asymmetric_conflict",
            filePath: mod.filePath,
            message: `Asymmetric conflict: "${mod.frontmatter.id}" conflicts with "${conflict}", but "${conflict}" does not declare a reciprocal conflict`,
          });
        }
      }
    }
    for (const inc of mod.frontmatter.auto_include) {
      if (!moduleMap.has(inc)) {
        errors.push({
          severity: "error",
          code: "broken_reference",
          filePath: mod.filePath,
          message: `Module "${mod.frontmatter.id}" auto_includes unknown module ID "${inc}"`,
        });
      }
    }
  }

  // 5. Resolve every preset through the resolver engine
  const catalogView: Catalog = {
    rootDir: resolvedRoot,
    version: "0.0.0",
    modules,
    presets,
    getModule: (id) => moduleMap.get(id),
    getModulesByDomain: (domain) => modules.filter((m) => m.frontmatter.domain === domain),
    getGroupsForDomain: (domain) =>
      Array.from(
        new Set(modules.filter((m) => m.frontmatter.domain === domain).map((m) => m.frontmatter.group)),
      ),
    getPreset: (id) => presetMap.get(id),
  };

  for (const preset of presets) {
    const resolved = resolveSelection(catalogView, {
      activeDomains: preset.config.domains,
      selectedModuleIds: preset.config.modules,
    });
    if (!resolved.ok) {
      for (const err of resolved.errors) {
        errors.push({
          severity: "error",
          code: "preset_resolution",
          filePath: preset.filePath,
          message: `Preset "${preset.config.id}": ${err.message}`,
        });
      }
    }
  }

  return {
    ok: errors.length === 0,
    rootDir: resolvedRoot,
    moduleCount: modules.length,
    presetCount: presets.length,
    errors,
    warnings,
  };
}
