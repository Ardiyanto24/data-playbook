import * as clack from "@clack/prompts";
import type { Catalog } from "../core/catalog.js";
import {
  DOMAIN_META,
  DOMAIN_SECTION_ORDER,
  isMultiSelectGroup,
  sortGroupNames,
} from "../core/groups.js";
import { filterCompatibleOptions } from "../core/resolver.js";
import { DOMAINS, SPEC_DOMAINS, type Domain } from "../core/schema.js";

const WIZARD_DOMAIN_ORDER = DOMAIN_SECTION_ORDER;

export interface SelectOption<T extends string> {
  value: T;
  label: string;
  hint?: string;
}

export interface PromptAdapter {
  intro(title: string): void;
  outro(message: string): void;
  note(message: string, title?: string): void;
  cancel(message: string): void;
  isCancel(value: unknown): value is symbol;
  select<T extends string>(opts: {
    message: string;
    options: SelectOption<T>[];
    initialValue?: T;
  }): Promise<T | symbol>;
  multiselect<T extends string>(opts: {
    message: string;
    options: SelectOption<T>[];
    initialValues?: T[];
    required?: boolean;
  }): Promise<T[] | symbol>;
  text(opts: {
    message: string;
    placeholder?: string;
    defaultValue?: string;
    initialValue?: string;
  }): Promise<string | symbol>;
}

export const clackPromptAdapter: PromptAdapter = {
  intro: (title) => clack.intro(title),
  outro: (message) => clack.outro(message),
  note: (message, title) => clack.note(message, title),
  cancel: (message) => clack.cancel(message),
  isCancel: (value): value is symbol => clack.isCancel(value),
  select: (opts) =>
    clack.select({
      message: opts.message,
      options: opts.options as Parameters<typeof clack.select>[0]["options"],
      initialValue: opts.initialValue,
    }) as Promise<never>,
  multiselect: (opts) =>
    clack.multiselect({
      message: opts.message,
      options: opts.options as Parameters<typeof clack.multiselect>[0]["options"],
      initialValues: opts.initialValues,
      required: opts.required,
    }) as Promise<never>,
  text: (opts) => clack.text(opts),
};

export interface WizardInitialSelection {
  domains?: readonly Domain[];
  preset?: string | null;
  selected?: readonly string[];
  outDir?: string;
  specDir?: string;
}

export interface WizardOptions {
  mode?: "init" | "reconfigure";
  initialSelection?: WizardInitialSelection;
  defaultOutDir?: string;
  defaultSpecDir?: string;
  prompts?: PromptAdapter;
}

export interface WizardResult {
  domains: Domain[];
  preset: string | null;
  selected: string[];
  outDir: string;
  specDir: string;
}

function shouldAskBridges(activeDomains: readonly Domain[]): boolean {
  const activeSet = new Set<Domain>(activeDomains);
  return SPEC_DOMAINS.some((d) => activeSet.has(d));
}

export async function runWizard(
  catalog: Catalog,
  options: WizardOptions = {},
): Promise<WizardResult | null> {
  const prompts = options.prompts ?? clackPromptAdapter;
  const mode = options.mode ?? "init";
  const initial = options.initialSelection;
  const defaultOutDir = initial?.outDir ?? options.defaultOutDir ?? "docs/guide";
  const defaultSpecDir = initial?.specDir ?? options.defaultSpecDir ?? "docs/spec";

  prompts.intro(
    mode === "reconfigure"
      ? "data-playbook reconfigure"
      : `data-playbook init (v${catalog.version})`,
  );

  if (mode === "init" && catalog.presets.length > 0) {
    const modeOptions: SelectOption<string>[] = [
      ...catalog.presets.map((p) => ({
        value: `preset:${p.config.id}`,
        label: `Preset: ${p.config.title}`,
        hint: `${p.config.id} (${p.config.domains.join(", ")})`,
      })),
      {
        value: "custom",
        label: "Custom (pilih domain dan modul secara manual)",
        hint: "wizard interaktif",
      },
    ];

    const pickedMode = await prompts.select({
      message: "Pilih preset siap pakai atau konfigurasi custom:",
      options: modeOptions,
      initialValue: initial?.preset ? `preset:${initial.preset}` : undefined,
    });
    if (prompts.isCancel(pickedMode)) {
      prompts.cancel("Dibatalkan oleh pengguna.");
      return null;
    }

    if (pickedMode.startsWith("preset:")) {
      const presetId = pickedMode.slice("preset:".length);
      const preset = catalog.getPreset(presetId);
      if (!preset) {
        prompts.cancel(`Preset "${presetId}" tidak ditemukan.`);
        return null;
      }

      const outDirInput = await prompts.text({
        message: "Folder output panduan GUIDE:",
        placeholder: defaultOutDir,
        defaultValue: defaultOutDir,
        initialValue: defaultOutDir,
      });
      if (prompts.isCancel(outDirInput)) {
        prompts.cancel("Dibatalkan oleh pengguna.");
        return null;
      }

      return {
        domains: [...preset.config.domains],
        preset: preset.config.id,
        selected: [...preset.config.modules],
        outDir: outDirInput.trim() || defaultOutDir,
        specDir: defaultSpecDir,
      };
    }
  }

  const initialDomains =
    initial?.domains && initial.domains.length > 0 ? [...initial.domains] : [...DOMAINS];

  const pickedDomains = await prompts.multiselect<Domain>({
    message: "Pilih domain panduan yang aktif untuk proyek ini:",
    options: DOMAINS.map((domain) => ({
      value: domain,
      label: DOMAIN_META[domain].label,
      hint: DOMAIN_META[domain].hint,
    })),
    initialValues: initialDomains,
    required: true,
  });
  if (prompts.isCancel(pickedDomains)) {
    prompts.cancel("Dibatalkan oleh pengguna.");
    return null;
  }

  const activeSet = new Set<Domain>(pickedDomains);
  const activeDomains = DOMAINS.filter((d) => activeSet.has(d));
  const initialSelectedSet = new Set<string>(initial?.selected ?? []);
  const selected: string[] = [];

  for (const domain of WIZARD_DOMAIN_ORDER) {
    if (domain === "bridge") {
      if (!shouldAskBridges(activeDomains)) {
        continue;
      }
    } else if (!activeSet.has(domain)) {
      continue;
    }

    const domainModules = catalog.getModulesByDomain(domain);
    if (domainModules.length === 0) {
      continue;
    }

    const groups = sortGroupNames(
      domain,
      catalog.getGroupsForDomain(domain).filter((g) => g !== "_core"),
    );

    for (const group of groups) {
      const groupModules = domainModules.filter((m) => m.frontmatter.group === group);
      const { compatible } = filterCompatibleOptions(
        catalog,
        selected,
        groupModules,
        activeDomains,
      );

      if (compatible.length === 0) {
        continue;
      }

      const isMulti = isMultiSelectGroup(domain, group);
      const promptOptions: SelectOption<string>[] = compatible.map((mod) => ({
        value: mod.frontmatter.id,
        label: mod.frontmatter.title,
        hint: mod.frontmatter.description,
      }));

      if (isMulti) {
        const preselected = compatible
          .map((m) => m.frontmatter.id)
          .filter((id) => initialSelectedSet.has(id));

        const picked = await prompts.multiselect<string>({
          message: `[${domain}] Pilih opsi ${group} (opsional, multi-select):`,
          options: promptOptions,
          initialValues: preselected,
          required: false,
        });
        if (prompts.isCancel(picked)) {
          prompts.cancel("Dibatalkan oleh pengguna.");
          return null;
        }
        selected.push(...picked);
      } else {
        const preselected = compatible.find((m) =>
          initialSelectedSet.has(m.frontmatter.id),
        )?.frontmatter.id;

        const picked = await prompts.select<string>({
          message: `[${domain}] Pilih ${group}:`,
          options: promptOptions,
          initialValue: preselected,
        });
        if (prompts.isCancel(picked)) {
          prompts.cancel("Dibatalkan oleh pengguna.");
          return null;
        }
        selected.push(picked);
      }
    }
  }

  let outDir = defaultOutDir;
  if (mode === "init") {
    const outDirInput = await prompts.text({
      message: "Folder output panduan GUIDE:",
      placeholder: defaultOutDir,
      defaultValue: defaultOutDir,
      initialValue: defaultOutDir,
    });
    if (prompts.isCancel(outDirInput)) {
      prompts.cancel("Dibatalkan oleh pengguna.");
      return null;
    }
    outDir = outDirInput.trim() || defaultOutDir;
  }

  return {
    domains: activeDomains,
    preset: null,
    selected: Array.from(new Set(selected)),
    outDir,
    specDir: defaultSpecDir,
  };
}
