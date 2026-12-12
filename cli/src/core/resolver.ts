import type { Catalog } from "./catalog.js";
import type { ParsedModule } from "./parser.js";
import type { Domain } from "./schema.js";

const BRIDGE_CORE_ID = "bridges/conventions/_core";
const MAX_AUTO_INCLUDE_PASSES = 5;

export interface ResolveInput {
  activeDomains: readonly Domain[];
  selectedModuleIds: readonly string[];
}

export interface ResolutionError {
  code:
    | "unknown_module"
    | "inactive_domain"
    | "missing_core"
    | "auto_include_cycle"
    | "missing_requirement"
    | "conflict";
  moduleId?: string;
  target?: string;
  message: string;
}

export interface ResolveResult {
  ok: boolean;
  activeDomains: Domain[];
  selected: string[];
  autoIncluded: string[];
  resolved: ParsedModule[];
  resolvedIds: string[];
  errors: ResolutionError[];
}

export interface CompatibleOptionResult {
  compatible: ParsedModule[];
  incompatible: Array<{ module: ParsedModule; reasons: string[] }>;
}

function compareText(a: string, b: string): number {
  return a < b ? -1 : a > b ? 1 : 0;
}

function isDomainActive(mod: ParsedModule, activeSet: ReadonlySet<Domain>): boolean {
  return mod.frontmatter.domain === "bridge" || activeSet.has(mod.frontmatter.domain);
}

function detectAutoIncludeCycle(
  catalog: Catalog,
  startIds: readonly string[],
  activeSet: ReadonlySet<Domain>,
): string[] | null {
  const state = new Map<string, number>();
  const stack: string[] = [];

  function dfs(id: string): string[] | null {
    state.set(id, 1);
    stack.push(id);

    const mod = catalog.getModule(id);
    if (mod) {
      for (const nextId of mod.frontmatter.auto_include) {
        const nextMod = catalog.getModule(nextId);
        if (!nextMod || !isDomainActive(nextMod, activeSet)) {
          continue;
        }
        const nextState = state.get(nextId) ?? 0;
        if (nextState === 1) {
          const cycleStart = stack.indexOf(nextId);
          return [...stack.slice(cycleStart), nextId];
        }
        if (nextState === 0) {
          const found = dfs(nextId);
          if (found) return found;
        }
      }
    }

    stack.pop();
    state.set(id, 2);
    return null;
  }

  for (const id of startIds) {
    if ((state.get(id) ?? 0) === 0) {
      const cycle = dfs(id);
      if (cycle) return cycle;
    }
  }
  return null;
}

function collectSatisfiedTokens(modules: readonly ParsedModule[]): Set<string> {
  const tokens = new Set<string>();
  for (const mod of modules) {
    tokens.add(mod.frontmatter.id);
    for (const cap of mod.frontmatter.provides) {
      tokens.add(cap);
    }
  }
  return tokens;
}

function findConflictsBetween(a: ParsedModule, b: ParsedModule): string | null {
  if (a.frontmatter.id === b.frontmatter.id) {
    return null;
  }
  const bTokens = new Set([b.frontmatter.id, ...b.frontmatter.provides]);
  for (const ref of a.frontmatter.conflicts) {
    if (bTokens.has(ref)) {
      return `"${a.frontmatter.id}" conflicts with "${b.frontmatter.id}" (rule: ${ref})`;
    }
  }
  const aTokens = new Set([a.frontmatter.id, ...a.frontmatter.provides]);
  for (const ref of b.frontmatter.conflicts) {
    if (aTokens.has(ref)) {
      return `"${b.frontmatter.id}" conflicts with "${a.frontmatter.id}" (rule: ${ref})`;
    }
  }
  return null;
}

export function resolveSelection(catalog: Catalog, input: ResolveInput): ResolveResult {
  const activeDomains = Array.from(new Set(input.activeDomains));
  const activeSet = new Set<Domain>(activeDomains);
  const selected = Array.from(new Set(input.selectedModuleIds));
  const errors: ResolutionError[] = [];

  const resolvedMap = new Map<string, ParsedModule>();
  const autoIncludedSet = new Set<string>();

  for (const id of selected) {
    const mod = catalog.getModule(id);
    if (!mod) {
      errors.push({
        code: "unknown_module",
        moduleId: id,
        message: `Unknown module ID: "${id}"`,
      });
      continue;
    }
    if (!isDomainActive(mod, activeSet)) {
      errors.push({
        code: "inactive_domain",
        moduleId: id,
        target: mod.frontmatter.domain,
        message: `Module "${id}" belongs to inactive domain "${mod.frontmatter.domain}"`,
      });
      continue;
    }
    resolvedMap.set(id, mod);
  }

  for (const domain of activeDomains) {
    const coreId = `${domain}/_core`;
    const coreMod = catalog.getModule(coreId);
    if (!coreMod) {
      errors.push({
        code: "missing_core",
        moduleId: coreId,
        target: domain,
        message: `Missing required core module "${coreId}" for active domain "${domain}"`,
      });
      continue;
    }
    if (!resolvedMap.has(coreId)) {
      resolvedMap.set(coreId, coreMod);
      autoIncludedSet.add(coreId);
    }
  }

  const cycle = detectAutoIncludeCycle(catalog, Array.from(resolvedMap.keys()), activeSet);
  if (cycle) {
    errors.push({
      code: "auto_include_cycle",
      moduleId: cycle[0],
      message: `Circular auto_include detected: ${cycle.join(" -> ")}`,
    });
  } else {
    for (let pass = 0; pass < MAX_AUTO_INCLUDE_PASSES; pass++) {
      let addedInPass = false;
      const snapshot = Array.from(resolvedMap.values());

      for (const mod of snapshot) {
        for (const incId of mod.frontmatter.auto_include) {
          const incMod = catalog.getModule(incId);
          if (!incMod) {
            errors.push({
              code: "unknown_module",
              moduleId: mod.frontmatter.id,
              target: incId,
              message: `Module "${mod.frontmatter.id}" auto_includes unknown module "${incId}"`,
            });
            continue;
          }
          if (!isDomainActive(incMod, activeSet)) {
            continue;
          }
          if (!resolvedMap.has(incId)) {
            resolvedMap.set(incId, incMod);
            autoIncludedSet.add(incId);
            addedInPass = true;
          }
        }
      }

      if (!addedInPass) {
        break;
      }
    }
  }

  const hasActiveBridge = Array.from(resolvedMap.values()).some(
    (mod) => mod.frontmatter.domain === "bridge",
  );
  if (hasActiveBridge && !resolvedMap.has(BRIDGE_CORE_ID)) {
    const bridgeCore = catalog.getModule(BRIDGE_CORE_ID);
    if (!bridgeCore) {
      errors.push({
        code: "missing_core",
        moduleId: BRIDGE_CORE_ID,
        target: "bridge",
        message: `Missing required bridge core module "${BRIDGE_CORE_ID}"`,
      });
    } else {
      resolvedMap.set(BRIDGE_CORE_ID, bridgeCore);
      autoIncludedSet.add(BRIDGE_CORE_ID);
    }
  }

  const resolved = Array.from(resolvedMap.values()).sort((a, b) => {
    const domainCmp = compareText(a.frontmatter.domain, b.frontmatter.domain);
    if (domainCmp !== 0) return domainCmp;
    const orderCmp = a.frontmatter.order - b.frontmatter.order;
    if (orderCmp !== 0) return orderCmp;
    return compareText(a.frontmatter.id, b.frontmatter.id);
  });

  const satisfied = collectSatisfiedTokens(resolved);

  for (const mod of resolved) {
    for (const req of mod.frontmatter.requires) {
      if (!satisfied.has(req)) {
        errors.push({
          code: "missing_requirement",
          moduleId: mod.frontmatter.id,
          target: req,
          message: `Module "${mod.frontmatter.id}" requires "${req}" which is not satisfied`,
        });
      }
    }
  }

  const reportedPairs = new Set<string>();
  for (let i = 0; i < resolved.length; i++) {
    const a = resolved[i]!;
    for (let j = i + 1; j < resolved.length; j++) {
      const b = resolved[j]!;
      const conflictMsg = findConflictsBetween(a, b);
      if (conflictMsg) {
        const pairKey = [a.frontmatter.id, b.frontmatter.id].sort(compareText).join("|");
        if (!reportedPairs.has(pairKey)) {
          reportedPairs.add(pairKey);
          errors.push({
            code: "conflict",
            moduleId: a.frontmatter.id,
            target: b.frontmatter.id,
            message: conflictMsg,
          });
        }
      }
    }
  }

  return {
    ok: errors.length === 0,
    activeDomains,
    selected,
    autoIncluded: Array.from(autoIncludedSet).sort(compareText),
    resolved,
    resolvedIds: resolved.map((m) => m.frontmatter.id),
    errors,
  };
}

export function filterCompatibleOptions(
  catalog: Catalog,
  currentSelection: readonly string[],
  candidates: readonly ParsedModule[],
  activeDomains: readonly Domain[],
): CompatibleOptionResult {
  const activeSet = new Set<Domain>(activeDomains);
  const base = resolveSelection(catalog, {
    activeDomains,
    selectedModuleIds: currentSelection,
  });

  const compatible: ParsedModule[] = [];
  const incompatible: Array<{ module: ParsedModule; reasons: string[] }> = [];

  for (const candidate of candidates) {
    const reasons: string[] = [];

    if (!isDomainActive(candidate, activeSet)) {
      reasons.push(`Domain "${candidate.frontmatter.domain}" is not active`);
    }

    const candidateBundle: ParsedModule[] = [candidate];
    for (const incId of candidate.frontmatter.auto_include) {
      const incMod = catalog.getModule(incId);
      if (incMod && isDomainActive(incMod, activeSet)) {
        candidateBundle.push(incMod);
      }
    }

    for (const existing of base.resolved) {
      for (const candMod of candidateBundle) {
        const conflict = findConflictsBetween(candMod, existing);
        if (conflict) {
          reasons.push(conflict);
        }
      }
    }

    const availableTokens = collectSatisfiedTokens([...base.resolved, ...candidateBundle]);
    for (const req of candidate.frontmatter.requires) {
      if (!availableTokens.has(req)) {
        reasons.push(`Requires "${req}"`);
      }
    }

    if (reasons.length === 0) {
      compatible.push(candidate);
    } else {
      incompatible.push({ module: candidate, reasons });
    }
  }

  return { compatible, incompatible };
}
