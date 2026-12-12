import type { Catalog } from "./catalog.js";
import {
  CAPABILITY_LABELS,
  DOMAIN_META,
  DOMAIN_SECTION_ORDER,
  getGroupMeta,
  sortGroupNames,
} from "./groups.js";
import {
  DOMAINS,
  DOMAIN_GUIDE_FILES,
  DOMAIN_SPEC_FILES,
  SPEC_DOMAINS,
  type Domain,
  type ModuleDomain,
  type SpecDomain,
} from "./schema.js";

interface EmbeddedModule {
  id: string;
  domain: ModuleDomain;
  group: string;
  title: string;
  description: string;
  order: number;
  provides: string[];
  requires: string[];
  conflicts: string[];
  auto_include: string[];
}

interface EmbeddedGroup {
  key: string;
  domain: ModuleDomain;
  group: string;
  title: string;
  description: string;
  multiple: boolean;
  modules: EmbeddedModule[];
}

interface EmbeddedSection {
  index: string;
  domain: ModuleDomain;
  label: string;
  hint: string;
  description: string;
  guideFile: string | null;
  specFile: string | null;
  groups: EmbeddedGroup[];
}

interface EmbeddedCatalogPayload {
  version: string;
  repoUrl: string;
  cliPrefix: string;
  domains: readonly Domain[];
  specDomains: readonly SpecDomain[];
  domainGuideFiles: Record<Domain, string>;
  domainSpecFiles: Record<SpecDomain, string>;
  domainMeta: typeof DOMAIN_META;
  capabilityLabels: typeof CAPABILITY_LABELS;
  presets: Array<{
    id: string;
    title: string;
    description: string;
    domains: Domain[];
    modules: string[];
  }>;
  sections: EmbeddedSection[];
  allModules: EmbeddedModule[];
}

function buildCatalogPayload(catalog: Catalog): EmbeddedCatalogPayload {
  const sections: EmbeddedSection[] = [];
  let sectionIdx = 1;

  for (const domain of DOMAIN_SECTION_ORDER) {
    const domainMeta = DOMAIN_META[domain];
    const groupNames = sortGroupNames(
      domain,
      catalog.getGroupsForDomain(domain).filter((g) => g !== "_core"),
    );
    const groups: EmbeddedGroup[] = [];

    for (const group of groupNames) {
      const groupMeta = getGroupMeta(domain, group);
      const mods = catalog
        .getModulesByDomain(domain)
        .filter((m) => m.frontmatter.group === group)
        .map((m) => ({
          id: m.frontmatter.id,
          domain: m.frontmatter.domain,
          group: m.frontmatter.group,
          title: m.frontmatter.title,
          description: m.frontmatter.description,
          order: m.frontmatter.order,
          provides: [...m.frontmatter.provides],
          requires: [...m.frontmatter.requires],
          conflicts: [...m.frontmatter.conflicts],
          auto_include: [...m.frontmatter.auto_include],
        }));

      if (mods.length === 0) continue;

      groups.push({
        key: `${domain}/${group}`,
        domain,
        group,
        title: groupMeta.title,
        description: groupMeta.description,
        multiple: groupMeta.multiple,
        modules: mods,
      });
    }

    if (groups.length === 0) continue;

    sections.push({
      index: String(sectionIdx).padStart(2, "0"),
      domain,
      label: domainMeta.label,
      hint: domainMeta.hint,
      description: domainMeta.description,
      guideFile: domainMeta.guideFile,
      specFile: domainMeta.specFile,
      groups,
    });
    sectionIdx += 1;
  }

  const allModules: EmbeddedModule[] = catalog.modules.map((m) => ({
    id: m.frontmatter.id,
    domain: m.frontmatter.domain,
    group: m.frontmatter.group,
    title: m.frontmatter.title,
    description: m.frontmatter.description,
    order: m.frontmatter.order,
    provides: [...m.frontmatter.provides],
    requires: [...m.frontmatter.requires],
    conflicts: [...m.frontmatter.conflicts],
    auto_include: [...m.frontmatter.auto_include],
  }));

  return {
    version: catalog.version,
    repoUrl: "https://github.com/Ardiyanto24/data-playbook",
    cliPrefix: "pnpm dlx github:Ardiyanto24/data-playbook",
    domains: DOMAINS,
    specDomains: SPEC_DOMAINS,
    domainGuideFiles: { ...DOMAIN_GUIDE_FILES },
    domainSpecFiles: { ...DOMAIN_SPEC_FILES },
    domainMeta: DOMAIN_META,
    capabilityLabels: CAPABILITY_LABELS,
    presets: catalog.presets.map((p) => ({
      id: p.config.id,
      title: p.config.title,
      description: p.config.description,
      domains: [...p.config.domains],
      modules: [...p.config.modules],
    })),
    sections,
    allModules,
  };
}

function safeJsonForScriptTag(value: unknown): string {
  return JSON.stringify(value)
    .replace(/</g, "\\u003c")
    .replace(/>/g, "\\u003e")
    .replace(/&/g, "\\u0026")
    .replace(/\u2028/g, "\\u2028")
    .replace(/\u2029/g, "\\u2029");
}

export function generateWebFormHtml(catalog: Catalog): string {
  const payload = buildCatalogPayload(catalog);
  const nonCoreCount = catalog.modules.filter((m) => m.frontmatter.group !== "_core").length;
  const serialized = safeJsonForScriptTag(payload);

  // Design Read (antislop DURING):
  // - Dials: ENERGY 1 (calm technical workbench), RHYTHM 1 (consistent scannable sections), MOTION 1 (hover/focus only)
  // - Palette: neutral warm stone/slate base + single deep teal accent (#0f6b5b light / #2fb89f dark) + functional amber/red for validation states only
  // - Typography: system sans-serif for crisp Indonesian readability + system monospace strictly for CLI commands, IDs, and file paths
  return `<!DOCTYPE html>
<html lang="id" data-theme="light">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1" />
  <title>data-playbook v${payload.version} | Konfigurator Standar Data Engineering</title>
  <style>
    :root {
      --bg: #f6f5f1;
      --surface: #ffffff;
      --surface-muted: #eeece6;
      --border: #d8d4ca;
      --border-strong: #b9b3a5;
      --text: #1b2024;
      --text-muted: #525b63;
      --accent: #0f6b5b;
      --accent-hover: #0b5649;
      --accent-soft: #e6f4f1;
      --accent-contrast: #ffffff;
      --warn-bg: #fef5e7;
      --warn-border: #d97706;
      --warn-text: #854d0e;
      --err-bg: #fef2f2;
      --err-border: #dc2626;
      --err-text: #991b1b;
      --focus: #0f6b5b;
      --radius-sm: 6px;
      --radius-md: 10px;
      --font-sans: system-ui, -apple-system, "Segoe UI", Roboto, sans-serif;
      --font-mono: ui-monospace, SFMono-Regular, Menlo, Consolas, monospace;
    }

    [data-theme="dark"] {
      --bg: #121518;
      --surface: #1a1f24;
      --surface-muted: #222830;
      --border: #313944;
      --border-strong: #475261;
      --text: #edf1f5;
      --text-muted: #a6b0bc;
      --accent: #2fb89f;
      --accent-hover: #42cca8;
      --accent-soft: #13312b;
      --accent-contrast: #0b1815;
      --warn-bg: #2c210e;
      --warn-border: #f59e0b;
      --warn-text: #fcd34d;
      --err-bg: #311618;
      --err-border: #f87171;
      --err-text: #fecaca;
      --focus: #2fb89f;
    }

    *, *::before, *::after { box-sizing: border-box; }

    html, body {
      margin: 0;
      padding: 0;
      background: var(--bg);
      color: var(--text);
      font-family: var(--font-sans);
      line-height: 1.55;
      overflow-x: hidden;
    }

    button, a[href], select, input[type="checkbox"], input[type="radio"], label[for] {
      cursor: pointer;
    }

    button:disabled, input:disabled {
      cursor: not-allowed;
    }

    :focus-visible {
      outline: 2px solid var(--focus);
      outline-offset: 2px;
    }

    .topbar {
      border-bottom: 1px solid var(--border);
      background: var(--surface);
    }

    .topbar-inner {
      max-width: 1320px;
      margin: 0 auto;
      padding: 16px 20px;
      display: flex;
      flex-wrap: wrap;
      align-items: center;
      justify-content: space-between;
      gap: 12px;
    }

    .brand h1 {
      margin: 0;
      font-size: 1.35rem;
      line-height: 1.25;
      letter-spacing: -0.01em;
    }

    .brand p {
      margin: 4px 0 0;
      color: var(--text-muted);
      font-size: 0.9rem;
    }

    .topbar-actions {
      display: flex;
      align-items: center;
      gap: 8px;
      flex-wrap: wrap;
    }

    .btn {
      display: inline-flex;
      align-items: center;
      justify-content: center;
      min-height: 44px;
      padding: 8px 14px;
      border-radius: var(--radius-sm);
      border: 1px solid var(--border-strong);
      background: var(--surface);
      color: var(--text);
      font-size: 0.875rem;
      font-weight: 600;
      text-decoration: none;
    }

    .btn:hover:not(:disabled) {
      background: var(--surface-muted);
    }

    .btn-primary {
      background: var(--accent);
      border-color: var(--accent);
      color: var(--accent-contrast);
    }

    .btn-primary:hover:not(:disabled) {
      background: var(--accent-hover);
      border-color: var(--accent-hover);
    }

    .btn:disabled {
      opacity: 0.5;
    }

    .domain-nav {
      border-bottom: 1px solid var(--border);
      background: var(--surface-muted);
    }

    .domain-nav-inner {
      max-width: 1320px;
      margin: 0 auto;
      padding: 8px 20px;
      display: flex;
      gap: 8px;
      overflow-x: auto;
    }

    .nav-link {
      display: inline-flex;
      align-items: center;
      min-height: 44px;
      padding: 6px 12px;
      border-radius: var(--radius-sm);
      color: var(--text);
      text-decoration: none;
      font-size: 0.85rem;
      font-weight: 600;
      white-space: nowrap;
      border: 1px solid transparent;
    }

    .nav-link:hover {
      background: var(--surface);
      border-color: var(--border);
    }

    .workspace {
      max-width: 1320px;
      margin: 0 auto;
      padding: 24px 20px 48px;
      display: grid;
      grid-template-columns: minmax(0, 1fr) 360px;
      gap: 24px;
      align-items: start;
    }

    @media (max-width: 980px) {
      .workspace {
        grid-template-columns: minmax(0, 1fr);
      }
    }

    .panel {
      background: var(--surface);
      border: 1px solid var(--border);
      border-radius: var(--radius-md);
      padding: 20px;
      margin-bottom: 20px;
    }

    .panel h2 {
      margin: 0 0 6px;
      font-size: 1.1rem;
      line-height: 1.3;
    }

    .panel-sub {
      margin: 0 0 16px;
      font-size: 0.9rem;
      color: var(--text-muted);
    }

    .preset-grid {
      display: grid;
      grid-template-columns: repeat(auto-fit, minmax(230px, 1fr));
      gap: 10px;
    }

    .preset-btn {
      text-align: left;
      padding: 12px 14px;
      min-height: 44px;
      border-radius: var(--radius-sm);
      border: 1px solid var(--border);
      background: var(--bg);
      color: var(--text);
      display: flex;
      flex-direction: column;
      gap: 4px;
    }

    .preset-btn:hover {
      border-color: var(--accent);
    }

    .preset-btn[aria-pressed="true"] {
      background: var(--accent-soft);
      border-color: var(--accent);
    }

    .preset-title {
      font-weight: 700;
      font-size: 0.9rem;
    }

    .preset-id {
      font-family: var(--font-mono);
      font-size: 0.78rem;
      color: var(--accent);
    }

    .preset-desc {
      font-size: 0.82rem;
      color: var(--text-muted);
    }

    .controls-row {
      display: grid;
      grid-template-columns: repeat(auto-fit, minmax(200px, 1fr));
      gap: 12px;
      margin-bottom: 14px;
    }

    .field label {
      display: block;
      font-size: 0.82rem;
      font-weight: 600;
      margin-bottom: 4px;
    }

    .field input[type="text"],
    .field input[type="search"] {
      width: 100%;
      min-height: 44px;
      padding: 8px 12px;
      border-radius: var(--radius-sm);
      border: 1px solid var(--border-strong);
      background: var(--surface);
      color: var(--text);
      font-size: 0.9rem;
      font-family: var(--font-sans);
    }

    .domain-checks {
      display: grid;
      grid-template-columns: repeat(auto-fit, minmax(210px, 1fr));
      gap: 8px;
    }

    .domain-chip {
      display: flex;
      align-items: flex-start;
      gap: 10px;
      padding: 10px 12px;
      min-height: 44px;
      border: 1px solid var(--border);
      border-radius: var(--radius-sm);
      background: var(--bg);
    }

    .domain-chip input {
      margin-top: 3px;
      width: 18px;
      height: 18px;
      accent-color: var(--accent);
    }

    .domain-chip-meta {
      font-size: 0.78rem;
      color: var(--text-muted);
      display: block;
    }

    .group-block {
      padding-top: 16px;
      margin-top: 16px;
      border-top: 1px solid var(--border);
    }

    .group-block:first-of-type {
      padding-top: 0;
      margin-top: 0;
      border-top: 0;
    }

    .group-header {
      display: flex;
      flex-wrap: wrap;
      align-items: baseline;
      justify-content: space-between;
      gap: 8px;
      margin-bottom: 4px;
    }

    .group-header h3 {
      margin: 0;
      font-size: 0.98rem;
    }

    .mode-tag {
      font-size: 0.75rem;
      font-weight: 600;
      color: var(--text-muted);
      background: var(--surface-muted);
      padding: 2px 8px;
      border-radius: var(--radius-sm);
    }

    .group-desc {
      margin: 0 0 10px;
      font-size: 0.85rem;
      color: var(--text-muted);
    }

    .option-list {
      display: flex;
      flex-direction: column;
      gap: 8px;
    }

    .option-item {
      display: flex;
      align-items: flex-start;
      gap: 10px;
      padding: 10px 12px;
      min-height: 44px;
      border: 1px solid var(--border);
      border-radius: var(--radius-sm);
      background: var(--surface);
    }

    .option-item:hover:not(.is-disabled) {
      border-color: var(--border-strong);
    }

    .option-item.is-selected {
      background: var(--accent-soft);
      border-color: var(--accent);
    }

    .option-item.is-disabled {
      opacity: 0.58;
      background: var(--surface-muted);
    }

    .option-item input {
      margin-top: 3px;
      width: 18px;
      height: 18px;
      flex-shrink: 0;
      accent-color: var(--accent);
    }

    .option-body {
      min-width: 0;
      flex: 1;
    }

    .option-title {
      font-weight: 600;
      font-size: 0.9rem;
    }

    .option-id {
      font-family: var(--font-mono);
      font-size: 0.78rem;
      color: var(--text-muted);
      margin-left: 6px;
      word-break: break-all;
    }

    .option-desc {
      font-size: 0.84rem;
      color: var(--text-muted);
      margin-top: 2px;
    }

    .option-note {
      font-size: 0.78rem;
      color: var(--warn-text);
      margin-top: 4px;
    }

    .sidebar {
      position: sticky;
      top: 16px;
    }

    .status-box {
      padding: 12px;
      border-radius: var(--radius-sm);
      font-size: 0.85rem;
      margin-bottom: 14px;
      border: 1px solid var(--border);
      background: var(--surface-muted);
    }

    .status-box.is-valid {
      background: var(--accent-soft);
      border-color: var(--accent);
    }

    .status-box.is-error {
      background: var(--err-bg);
      border-color: var(--err-border);
      color: var(--err-text);
    }

    .status-box.is-empty {
      background: var(--warn-bg);
      border-color: var(--warn-border);
      color: var(--warn-text);
    }

    .status-list {
      margin: 6px 0 0;
      padding-left: 18px;
    }

    .file-list {
      list-style: none;
      margin: 0 0 14px;
      padding: 0;
      font-family: var(--font-mono);
      font-size: 0.8rem;
      display: flex;
      flex-direction: column;
      gap: 4px;
    }

    .file-list li {
      padding: 4px 8px;
      background: var(--bg);
      border: 1px solid var(--border);
      border-radius: 4px;
      word-break: break-all;
    }

    .cmd-box {
      background: var(--surface-muted);
      border: 1px solid var(--border);
      border-radius: var(--radius-sm);
      padding: 10px;
      font-family: var(--font-mono);
      font-size: 0.78rem;
      white-space: pre-wrap;
      word-break: break-word;
      margin: 0 0 12px;
    }

    .stack-actions {
      display: flex;
      flex-direction: column;
      gap: 8px;
    }

    .feedback {
      font-size: 0.82rem;
      color: var(--accent);
      min-height: 20px;
      margin-top: 6px;
    }

    .hidden {
      display: none !important;
    }

    footer {
      max-width: 1320px;
      margin: 0 auto;
      padding: 16px 20px 32px;
      border-top: 1px solid var(--border);
      color: var(--text-muted);
      font-size: 0.84rem;
      display: flex;
      flex-wrap: wrap;
      justify-content: space-between;
      gap: 8px;
    }

    footer a {
      color: var(--accent);
      font-weight: 600;
    }
  </style>
</head>
<body>
  <header class="topbar">
    <div class="topbar-inner">
      <div class="brand">
        <h1>data-playbook Konfigurator</h1>
        <p>Katalog v${payload.version} (${payload.allModules.length} modul, ${nonCoreCount} opsi, ${payload.presets.length} preset). Pisahkan SPEC proyek dan aturan teknis AI secara bersih.</p>
      </div>
      <div class="topbar-actions">
        <button type="button" class="btn" id="themeToggle" aria-pressed="false">Mode Gelap</button>
        <button type="button" class="btn" id="resetBtn">Reset Pilihan</button>
      </div>
    </div>
  </header>

  <nav class="domain-nav" aria-label="Navigasi domain">
    <div class="domain-nav-inner" id="domainNav"></div>
  </nav>

  <main class="workspace">
    <div class="main-col">
      <section class="panel" id="sec-presets" aria-labelledby="h-presets">
        <h2 id="h-presets">1. Preset Awal (Opsional)</h2>
        <p class="panel-sub">Pilih salah satu preset untuk mengisi cepat seluruh domain dan modul, lalu ubah sesuai kebutuhan proyek Anda.</p>
        <div class="preset-grid" id="presetGrid"></div>
      </section>

      <section class="panel" id="sec-project" aria-labelledby="h-project">
        <h2 id="h-project">2. Folder Output & Domain Aktif</h2>
        <p class="panel-sub">6 domain data &amp; observability memiliki pasangan file SPEC dan GUIDE; domain Git dan Ops hanya menghasilkan file GUIDE aturan.</p>
        <div class="controls-row">
          <div class="field">
            <label for="outDirInput">Folder output GUIDE</label>
            <input type="text" id="outDirInput" value="docs/guide" />
          </div>
          <div class="field">
            <label for="specDirInput">Folder pasangan SPEC</label>
            <input type="text" id="specDirInput" value="docs/spec" />
          </div>
          <div class="field">
            <label for="searchInput">Cari modul atau kata kunci</label>
            <input type="search" id="searchInput" placeholder="contoh: clickhouse, dbt, openapi, dagster" />
          </div>
        </div>
        <div class="domain-checks" id="domainChecks"></div>
      </section>

      <div id="sectionsContainer"></div>
    </div>

    <aside class="sidebar" aria-label="Ringkasan konfigurasi">
      <section class="panel">
        <h2>Ringkasan & Validasi</h2>
        <div id="statusBox" class="status-box" role="status" aria-live="polite"></div>

        <h3>File GUIDE yang Dihasilkan</h3>
        <ul class="file-list" id="guideFilesList"></ul>

        <h3>Pasangan File SPEC Proyek</h3>
        <ul class="file-list" id="specFilesList"></ul>

        <h3>Perintah CLI</h3>
        <pre class="cmd-box" id="cliPreview"></pre>

        <div class="stack-actions">
          <button type="button" class="btn btn-primary" id="downloadMdBtn">Unduh PLAYBOOK_FORM.md</button>
          <button type="button" class="btn" id="downloadYamlBtn">Unduh playbook.form.yaml</button>
          <button type="button" class="btn" id="copyCliBtn">Salin Perintah CLI</button>
        </div>
        <div class="feedback" id="actionFeedback" role="status" aria-live="polite"></div>
      </section>
    </aside>
  </main>

  <footer>
    <span>data-playbook v${payload.version} (offline-ready standalone form)</span>
    <a href="${payload.repoUrl}" target="_blank" rel="noopener noreferrer">Repositori GitHub data-playbook</a>
  </footer>

  <script id="catalog-data" type="application/json">${serialized}</script>
  <script>
    (function () {
      const DATA = JSON.parse(document.getElementById("catalog-data").textContent);
      const moduleById = new Map(DATA.allModules.map((m) => [m.id, m]));
      const specDomainSet = new Set(DATA.specDomains);

      const state = {
        preset: null,
        domains: new Set(DATA.domains),
        selected: new Set(),
        outDir: "docs/guide",
        specDir: "docs/spec",
        search: "",
      };

      const el = {
        themeToggle: document.getElementById("themeToggle"),
        resetBtn: document.getElementById("resetBtn"),
        domainNav: document.getElementById("domainNav"),
        presetGrid: document.getElementById("presetGrid"),
        outDirInput: document.getElementById("outDirInput"),
        specDirInput: document.getElementById("specDirInput"),
        searchInput: document.getElementById("searchInput"),
        domainChecks: document.getElementById("domainChecks"),
        sectionsContainer: document.getElementById("sectionsContainer"),
        statusBox: document.getElementById("statusBox"),
        guideFilesList: document.getElementById("guideFilesList"),
        specFilesList: document.getElementById("specFilesList"),
        cliPreview: document.getElementById("cliPreview"),
        downloadMdBtn: document.getElementById("downloadMdBtn"),
        downloadYamlBtn: document.getElementById("downloadYamlBtn"),
        copyCliBtn: document.getElementById("copyCliBtn"),
        actionFeedback: document.getElementById("actionFeedback"),
      };

      function normalizeDir(raw, fallback) {
        const cleaned = (raw || "").replace(/\\\\/g, "/").replace(/^\\.\\//, "").replace(/\\/+$/, "");
        return cleaned.length > 0 ? cleaned : fallback;
      }

      function formatReq(ref) {
        return DATA.capabilityLabels[ref] || ref;
      }

      function isDomainActive(mod) {
        return mod.domain === "bridge" || state.domains.has(mod.domain);
      }

      function resolveCurrent() {
        const activeDomains = DATA.domains.filter((d) => state.domains.has(d));
        const resolvedMap = new Map();
        const errors = [];

        for (const id of state.selected) {
          const mod = moduleById.get(id);
          if (!mod) continue;
          if (!isDomainActive(mod)) continue;
          resolvedMap.set(id, mod);
        }

        for (const d of activeDomains) {
          const core = moduleById.get(d + "/_core");
          if (core) resolvedMap.set(core.id, core);
        }

        for (let pass = 0; pass < 5; pass++) {
          let added = false;
          for (const mod of Array.from(resolvedMap.values())) {
            for (const incId of mod.auto_include) {
              const incMod = moduleById.get(incId);
              if (incMod && isDomainActive(incMod) && !resolvedMap.has(incId)) {
                resolvedMap.set(incId, incMod);
                added = true;
              }
            }
          }
          if (!added) break;
        }

        const hasBridge = Array.from(resolvedMap.values()).some((m) => m.domain === "bridge");
        if (hasBridge) {
          const bCore = moduleById.get("bridges/conventions/_core");
          if (bCore) resolvedMap.set(bCore.id, bCore);
        }

        const resolved = Array.from(resolvedMap.values());
        const tokens = new Set();
        for (const m of resolved) {
          tokens.add(m.id);
          for (const cap of m.provides) tokens.add(cap);
        }

        for (const m of resolved) {
          for (const req of m.requires) {
            if (!tokens.has(req)) {
              errors.push(m.title + " membutuhkan: " + formatReq(req));
            }
          }
        }

        const reported = new Set();
        for (let i = 0; i < resolved.length; i++) {
          const a = resolved[i];
          const aTokens = new Set([a.id, ...a.provides]);
          for (let j = i + 1; j < resolved.length; j++) {
            const b = resolved[j];
            const bTokens = new Set([b.id, ...b.provides]);
            const conflictAB = a.conflicts.some((c) => bTokens.has(c));
            const conflictBA = b.conflicts.some((c) => aTokens.has(c));
            if (conflictAB || conflictBA) {
              const key = [a.id, b.id].sort().join("|");
              if (!reported.has(key)) {
                reported.add(key);
                errors.push("Konflik antara " + a.title + " dan " + b.title);
              }
            }
          }
        }

        return { activeDomains, resolved, resolvedMap, tokens, errors };
      }

      function checkOptionConflict(mod, resolution) {
        if (state.selected.has(mod.id)) return null;
        for (const existing of resolution.resolved) {
          if (existing.id === mod.id) continue;
          if (existing.domain === mod.domain && existing.group === mod.group) continue;
          const eTokens = new Set([existing.id, ...existing.provides]);
          const mTokens = new Set([mod.id, ...mod.provides]);
          if (mod.conflicts.some((c) => eTokens.has(c)) || existing.conflicts.some((c) => mTokens.has(c))) {
            return "Konflik dengan " + existing.title;
          }
        }
        return null;
      }

      function setFeedback(text) {
        el.actionFeedback.textContent = text;
      }

      function buildMarkdownOutput(res) {
        const outDir = normalizeDir(state.outDir, "docs/guide");
        const specDir = normalizeDir(state.specDir, "docs/spec");
        const lines = [
          "<!-- data-playbook-form:md | catalog v" + DATA.version + " -->",
          "",
          "# Formulir Pemilihan Standar Proyek Data Engineering (\`data-playbook\`)",
          "",
          "## Pengaturan Proyek",
          "",
          "- out_dir: \`" + outDir + "\`",
          "- spec_dir: \`" + specDir + "\`",
          "- preset: \`" + (state.preset || "") + "\`",
          "",
          "## Domain Aktif",
          "",
        ];
        for (const d of DATA.domains) {
          const mark = state.domains.has(d) ? "x" : " ";
          lines.push("- [" + mark + "] \`" + d + "\` **" + DATA.domainMeta[d].label + "**");
        }
        for (const sec of DATA.sections) {
          lines.push("", "## " + sec.index + ". " + sec.label);
          for (const grp of sec.groups) {
            lines.push("", "### " + grp.title);
            for (const m of grp.modules) {
              const mark = state.selected.has(m.id) ? "x" : " ";
              lines.push("- [" + mark + "] \`" + m.id + "\` **" + m.title + "**: " + m.description);
            }
          }
        }
        lines.push("");
        return lines.join("\\n");
      }

      function buildYamlOutput(res) {
        const outDir = normalizeDir(state.outDir, "docs/guide");
        const specDir = normalizeDir(state.specDir, "docs/spec");
        const activeSelected = Array.from(state.selected).filter((id) => {
          const m = moduleById.get(id);
          return m && isDomainActive(m);
        });
        const lines = [
          "# data-playbook-form:yaml | catalog v" + DATA.version,
          "out_dir: " + outDir,
          "spec_dir: " + specDir,
          "preset: " + (state.preset || "null"),
          "domains:",
          ...res.activeDomains.map((d) => "  - " + d),
          "modules:",
          ...(activeSelected.length > 0 ? activeSelected.map((id) => "  - " + id) : ["  # (belum ada modul dipilih)"]),
          "",
        ];
        return lines.join("\\n");
      }

      function buildCliCommand(res) {
        const outDir = normalizeDir(state.outDir, "docs/guide");
        const specDir = normalizeDir(state.specDir, "docs/spec");
        if (res.activeDomains.length === 0) {
          return "# Pilih minimal satu domain terlebih dulu.";
        }
        if (state.preset) {
          return DATA.cliPrefix + " init --preset " + state.preset + " --out " + outDir + " --spec-dir " + specDir + " --yes";
        }
        const mods = Array.from(state.selected).filter((id) => {
          const m = moduleById.get(id);
          return m && isDomainActive(m);
        });
        const parts = [
          DATA.cliPrefix + " init",
          "--domains " + res.activeDomains.join(","),
        ];
        if (mods.length > 0) parts.push("--modules " + mods.join(","));
        if (outDir !== "docs/guide") parts.push("--out " + outDir);
        if (specDir !== "docs/spec") parts.push("--spec-dir " + specDir);
        parts.push("--yes");
        return parts.join(" ");
      }

      function triggerDownload(filename, content, mime) {
        const blob = new Blob([content], { type: mime });
        const url = URL.createObjectURL(blob);
        const a = document.createElement("a");
        a.href = url;
        a.download = filename;
        document.body.appendChild(a);
        a.click();
        a.remove();
        URL.revokeObjectURL(url);
      }

      function renderNav() {
        el.domainNav.innerHTML = "";
        const presetLink = document.createElement("a");
        presetLink.className = "nav-link";
        presetLink.href = "#sec-presets";
        presetLink.textContent = "Preset";
        el.domainNav.appendChild(presetLink);

        for (const sec of DATA.sections) {
          if (sec.domain !== "bridge" && !state.domains.has(sec.domain)) continue;
          const a = document.createElement("a");
          a.className = "nav-link";
          a.href = "#sec-" + sec.domain;
          a.textContent = sec.label;
          el.domainNav.appendChild(a);
        }
      }

      function renderPresets() {
        el.presetGrid.innerHTML = "";
        for (const p of DATA.presets) {
          const btn = document.createElement("button");
          btn.type = "button";
          btn.className = "preset-btn";
          btn.setAttribute("aria-pressed", state.preset === p.id ? "true" : "false");
          btn.innerHTML =
            '<span class="preset-title"></span>' +
            '<span class="preset-id"></span>' +
            '<span class="preset-desc"></span>';
          btn.querySelector(".preset-title").textContent = p.title;
          btn.querySelector(".preset-id").textContent = p.id;
          btn.querySelector(".preset-desc").textContent = p.description;
          btn.addEventListener("click", () => {
            state.preset = p.id;
            state.domains = new Set(p.domains);
            state.selected = new Set(p.modules);
            setFeedback("Preset " + p.id + " diterapkan.");
            renderAll();
          });
          el.presetGrid.appendChild(btn);
        }
      }

      function renderDomainChecks() {
        el.domainChecks.innerHTML = "";
        for (const d of DATA.domains) {
          const meta = DATA.domainMeta[d];
          const label = document.createElement("label");
          label.className = "domain-chip";
          label.setAttribute("for", "dom-" + d);

          const input = document.createElement("input");
          input.type = "checkbox";
          input.id = "dom-" + d;
          input.checked = state.domains.has(d);
          input.addEventListener("change", () => {
            state.preset = null;
            if (input.checked) {
              state.domains.add(d);
            } else {
              state.domains.delete(d);
            }
            renderAll();
          });

          const textWrap = document.createElement("span");
          const title = document.createElement("strong");
          title.textContent = meta.label;
          const sub = document.createElement("span");
          sub.className = "domain-chip-meta";
          sub.textContent = meta.specFile ? meta.guideFile + " + " + meta.specFile : meta.guideFile + " (aturan saja)";
          textWrap.appendChild(title);
          textWrap.appendChild(sub);

          label.appendChild(input);
          label.appendChild(textWrap);
          el.domainChecks.appendChild(label);
        }
      }

      function renderSections(res) {
        el.sectionsContainer.innerHTML = "";
        const q = state.search.trim().toLowerCase();
        let visibleSections = 0;

        for (const sec of DATA.sections) {
          if (sec.domain !== "bridge" && !state.domains.has(sec.domain)) continue;

          const sectionEl = document.createElement("section");
          sectionEl.className = "panel";
          sectionEl.id = "sec-" + sec.domain;

          const h2 = document.createElement("h2");
          h2.textContent = sec.index + ". " + sec.label;
          const sub = document.createElement("p");
          sub.className = "panel-sub";
          sub.textContent = sec.description;
          sectionEl.appendChild(h2);
          sectionEl.appendChild(sub);

          let renderedGroups = 0;
          for (const grp of sec.groups) {
            const matchingMods = grp.modules.filter((m) => {
              if (!q) return true;
              const hay = (m.id + " " + m.title + " " + m.description + " " + grp.title).toLowerCase();
              return hay.includes(q);
            });
            if (matchingMods.length === 0) continue;

            renderedGroups += 1;
            const grpEl = document.createElement("div");
            grpEl.className = "group-block";

            const gh = document.createElement("div");
            gh.className = "group-header";
            const h3 = document.createElement("h3");
            h3.textContent = grp.title;
            const tag = document.createElement("span");
            tag.className = "mode-tag";
            tag.textContent = grp.multiple ? "Multi-select" : "Pilih 1";
            gh.appendChild(h3);
            gh.appendChild(tag);

            const gd = document.createElement("p");
            gd.className = "group-desc";
            gd.textContent = grp.description;

            const list = document.createElement("div");
            list.className = "option-list";

            for (const m of matchingMods) {
              const isSelected = state.selected.has(m.id);
              const conflictReason = checkOptionConflict(m, res);

              const item = document.createElement("label");
              item.className = "option-item" + (isSelected ? " is-selected" : "") + (conflictReason ? " is-disabled" : "");
              const inputId = "opt-" + m.id.replace(/[^a-z0-9]/gi, "_");
              item.setAttribute("for", inputId);

              const input = document.createElement("input");
              input.type = grp.multiple ? "checkbox" : "radio";
              input.name = "grp-" + grp.key;
              input.id = inputId;
              input.checked = isSelected;
              input.disabled = Boolean(conflictReason);
              input.addEventListener("change", () => {
                state.preset = null;
                if (grp.multiple) {
                  if (input.checked) state.selected.add(m.id);
                  else state.selected.delete(m.id);
                } else {
                  for (const sibling of grp.modules) state.selected.delete(sibling.id);
                  if (input.checked) state.selected.add(m.id);
                }
                renderAll();
              });

              const body = document.createElement("div");
              body.className = "option-body";

              const top = document.createElement("div");
              const titleSpan = document.createElement("span");
              titleSpan.className = "option-title";
              titleSpan.textContent = m.title;
              const idSpan = document.createElement("span");
              idSpan.className = "option-id";
              idSpan.textContent = m.id;
              top.appendChild(titleSpan);
              top.appendChild(idSpan);

              const desc = document.createElement("div");
              desc.className = "option-desc";
              desc.textContent = m.description;
              body.appendChild(top);
              body.appendChild(desc);

              const notes = [];
              if (conflictReason) notes.push(conflictReason);
              if (m.requires.length > 0) notes.push("Syarat: " + m.requires.map(formatReq).join(", "));
              if (m.auto_include.length > 0) notes.push("Otomatis tambah: " + m.auto_include.join(", "));
              if (notes.length > 0) {
                const noteDiv = document.createElement("div");
                noteDiv.className = "option-note";
                noteDiv.textContent = notes.join(" | ");
                body.appendChild(noteDiv);
              }

              item.appendChild(input);
              item.appendChild(body);
              list.appendChild(item);
            }

            grpEl.appendChild(gh);
            grpEl.appendChild(gd);
            grpEl.appendChild(list);
            sectionEl.appendChild(grpEl);
          }

          if (renderedGroups > 0) {
            el.sectionsContainer.appendChild(sectionEl);
            visibleSections += 1;
          }
        }

        if (visibleSections === 0) {
          const empty = document.createElement("section");
          empty.className = "panel";
          const h2 = document.createElement("h2");
          h2.textContent = "Tidak ada modul yang cocok";
          const p = document.createElement("p");
          p.className = "panel-sub";
          p.textContent = state.domains.size === 0
            ? "Belum ada domain aktif. Centang minimal satu domain pada bagian 2 di atas."
            : "Tidak ada modul yang sesuai dengan kata kunci pencarian. Hapus pencarian untuk melihat semua opsi.";
          empty.appendChild(h2);
          empty.appendChild(p);
          el.sectionsContainer.appendChild(empty);
        }
      }

      function renderSummary(res) {
        const outDir = normalizeDir(state.outDir, "docs/guide");
        const specDir = normalizeDir(state.specDir, "docs/spec");

        if (res.activeDomains.length === 0) {
          el.statusBox.className = "status-box is-empty";
          el.statusBox.textContent = "Belum ada domain aktif. Pilih minimal 1 domain agar panduan dapat dikompilasi.";
        } else if (res.errors.length > 0) {
          el.statusBox.className = "status-box is-error";
          el.statusBox.innerHTML = "<strong>Perlu penyesuaian (" + res.errors.length + "):</strong>";
          const ul = document.createElement("ul");
          ul.className = "status-list";
          for (const err of res.errors) {
            const li = document.createElement("li");
            li.textContent = err;
            ul.appendChild(li);
          }
          el.statusBox.appendChild(ul);
        } else {
          el.statusBox.className = "status-box is-valid";
          el.statusBox.textContent =
            "Konfigurasi valid: " +
            res.activeDomains.length +
            " domain aktif, " +
            res.resolved.length +
            " modul total (termasuk _core).";
        }

        el.guideFilesList.innerHTML = "";
        for (const d of res.activeDomains) {
          const li = document.createElement("li");
          li.textContent = outDir + "/" + DATA.domainGuideFiles[d];
          el.guideFilesList.appendChild(li);
        }
        if (res.activeDomains.length > 0) {
          const mLi = document.createElement("li");
          mLi.textContent = ".guides.json + AGENTS.md";
          el.guideFilesList.appendChild(mLi);
        }

        el.specFilesList.innerHTML = "";
        const activeSpecs = res.activeDomains.filter((d) => specDomainSet.has(d));
        if (activeSpecs.length === 0) {
          const li = document.createElement("li");
          li.textContent = "(hanya domain aturan: tidak butuh file SPEC terpisah)";
          el.specFilesList.appendChild(li);
        } else {
          const projLi = document.createElement("li");
          projLi.textContent = specDir + "/PROJECT_SPEC.md";
          el.specFilesList.appendChild(projLi);
          for (const d of activeSpecs) {
            const li = document.createElement("li");
            li.textContent = specDir + "/" + DATA.domainSpecFiles[d];
            el.specFilesList.appendChild(li);
          }
        }

        el.cliPreview.textContent = buildCliCommand(res);
        const disableExport = res.activeDomains.length === 0 || res.errors.length > 0;
        el.downloadMdBtn.disabled = disableExport;
        el.downloadYamlBtn.disabled = disableExport;
        el.copyCliBtn.disabled = disableExport;
      }

      function renderAll() {
        const res = resolveCurrent();
        renderNav();
        renderPresets();
        renderDomainChecks();
        renderSections(res);
        renderSummary(res);
      }

      el.themeToggle.addEventListener("click", () => {
        const root = document.documentElement;
        const isDark = root.getAttribute("data-theme") === "dark";
        const next = isDark ? "light" : "dark";
        root.setAttribute("data-theme", next);
        el.themeToggle.textContent = next === "dark" ? "Mode Terang" : "Mode Gelap";
        el.themeToggle.setAttribute("aria-pressed", next === "dark" ? "true" : "false");
      });

      el.resetBtn.addEventListener("click", () => {
        state.preset = null;
        state.domains = new Set(DATA.domains);
        state.selected = new Set();
        state.outDir = "docs/guide";
        state.specDir = "docs/spec";
        state.search = "";
        el.outDirInput.value = state.outDir;
        el.specDirInput.value = state.specDir;
        el.searchInput.value = "";
        setFeedback("Pilihan direset ke kosong.");
        renderAll();
      });

      el.outDirInput.addEventListener("input", () => {
        state.outDir = el.outDirInput.value;
        renderSummary(resolveCurrent());
      });

      el.specDirInput.addEventListener("input", () => {
        state.specDir = el.specDirInput.value;
        renderSummary(resolveCurrent());
      });

      el.searchInput.addEventListener("input", () => {
        state.search = el.searchInput.value;
        renderSections(resolveCurrent());
      });

      el.downloadMdBtn.addEventListener("click", () => {
        const res = resolveCurrent();
        triggerDownload("PLAYBOOK_FORM.md", buildMarkdownOutput(res), "text/markdown;charset=utf-8");
        setFeedback("PLAYBOOK_FORM.md berhasil diunduh.");
      });

      el.downloadYamlBtn.addEventListener("click", () => {
        const res = resolveCurrent();
        triggerDownload("playbook.form.yaml", buildYamlOutput(res), "text/yaml;charset=utf-8");
        setFeedback("playbook.form.yaml berhasil diunduh.");
      });

      el.copyCliBtn.addEventListener("click", async () => {
        const text = buildCliCommand(resolveCurrent());
        try {
          await navigator.clipboard.writeText(text);
          setFeedback("Perintah CLI disalin ke clipboard.");
        } catch {
          setFeedback("Gagal menyalin otomatis. Salin manual dari kotak perintah di atas.");
        }
      });

      renderAll();
    })();
  </script>
</body>
</html>
`;
}
