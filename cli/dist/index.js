#!/usr/bin/env node

// cli/src/index.ts
import { readFileSync as readFileSync8, realpathSync } from "fs";
import { fileURLToPath as fileURLToPath2 } from "url";
import { Command } from "commander";

// cli/src/commands/form.ts
import { existsSync as existsSync5, mkdirSync as mkdirSync3, writeFileSync as writeFileSync3 } from "fs";
import { dirname as dirname2, resolve as resolve5 } from "path";

// cli/src/core/catalog.ts
import { existsSync, readFileSync as readFileSync2, readdirSync } from "fs";
import { join, resolve } from "path";
import yaml from "js-yaml";

// cli/src/core/parser.ts
import { readFileSync } from "fs";
import matter from "gray-matter";

// cli/src/core/schema.ts
import { z } from "zod";
var DOMAINS = [
  "ingestion",
  "warehouse",
  "serving",
  "consumption",
  "orchestration",
  "observability",
  "git",
  "ops"
];
var DomainSchema = z.enum(DOMAINS);
var SPEC_DOMAINS = [
  "ingestion",
  "warehouse",
  "serving",
  "consumption",
  "orchestration",
  "observability"
];
var SpecDomainSchema = z.enum(SPEC_DOMAINS);
var MODULE_DOMAINS = [...DOMAINS, "bridge"];
var ModuleDomainSchema = z.enum(MODULE_DOMAINS);
var PROJECT_SPEC_FILENAME = "PROJECT_SPEC.md";
var DOMAIN_GUIDE_FILES = {
  ingestion: "INGESTION_GUIDE.md",
  warehouse: "WAREHOUSE_GUIDE.md",
  serving: "SERVING_GUIDE.md",
  consumption: "CONSUMPTION_GUIDE.md",
  orchestration: "ORCHESTRATION_GUIDE.md",
  observability: "OBSERVABILITY_GUIDE.md",
  git: "GIT_GUIDE.md",
  ops: "OPS_GUIDE.md"
};
var DOMAIN_SPEC_FILES = {
  ingestion: "INGESTION_SPEC.md",
  warehouse: "WAREHOUSE_SPEC.md",
  serving: "SERVING_SPEC.md",
  consumption: "CONSUMPTION_SPEC.md",
  orchestration: "ORCHESTRATION_SPEC.md",
  observability: "OBSERVABILITY_SPEC.md"
};
var SPEC_DOMAIN_SET = new Set(SPEC_DOMAINS);
function isSpecDomain(domain) {
  return SPEC_DOMAIN_SET.has(domain);
}
function getGuideFilename(domain) {
  return DOMAIN_GUIDE_FILES[domain];
}
function getSpecFilename(domain) {
  return DOMAIN_SPEC_FILES[domain];
}
var ModuleIdSchema = z.string().min(1).regex(/^[a-z0-9][a-z0-9/_-]*$/, "Module ID must use lowercase letters, numbers, '/', '_', or '-'");
var TagOrIdSchema = z.string().min(1).regex(/^[a-z0-9][a-z0-9/:_-]*$/, "Reference must be a valid module ID or capability tag");
var SlugSchema = z.string().min(1).regex(/^[a-z0-9][a-z0-9_-]*$/, "Identifier must use lowercase letters, numbers, '_' or '-'");
var ModuleFrontmatterSchema = z.object({
  id: ModuleIdSchema,
  domain: ModuleDomainSchema,
  group: z.string().min(1),
  title: z.string().min(1),
  description: z.string().min(1),
  order: z.number().int().min(0),
  provides: z.array(TagOrIdSchema).default([]),
  requires: z.array(TagOrIdSchema).default([]),
  conflicts: z.array(TagOrIdSchema).default([]),
  auto_include: z.array(ModuleIdSchema).default([])
}).strict();
var UniqueDomainsSchema = z.array(DomainSchema).min(1).refine((items) => new Set(items).size === items.length, {
  message: "Domains must not contain duplicates"
});
var PresetSchema = z.object({
  id: SlugSchema,
  title: z.string().min(1),
  description: z.string().min(1),
  domains: UniqueDomainsSchema,
  modules: z.array(ModuleIdSchema).min(1)
}).strict();
var GuidesManifestSchema = z.object({
  schemaVersion: z.literal(1),
  catalogVersion: z.string().min(1),
  outDir: z.string().min(1),
  specDir: z.string().min(1).default("docs/spec"),
  domains: UniqueDomainsSchema,
  preset: SlugSchema.nullable(),
  selected: z.array(ModuleIdSchema),
  resolved: z.array(ModuleIdSchema).min(1)
}).strict();

// cli/src/core/parser.ts
var TARGET_DIRECTIVE_RE = /^<!--\s*target:\s*([^\s>]+)\s*-->$/;
var CHECKLIST_DIRECTIVE_RE = /^<!--\s*checklist\s*-->$/;
var CHECKLIST_ITEM_RE = /^[-*]\s+(?:\[[ xX]\]\s+)?(.+)$/;
var FENCE_RE = /^(`{3,}|~{3,})/;
function updateFenceState(line, activeFence) {
  const trimmed = line.trimStart();
  const match = FENCE_RE.exec(trimmed);
  if (!match) {
    return activeFence;
  }
  const marker = match[1];
  if (activeFence === null) {
    return marker;
  }
  if (trimmed.startsWith(activeFence[0].repeat(activeFence.length)) && trimmed.trim() === marker) {
    return null;
  }
  return activeFence;
}
function splitBodyAndChecklist(content, filePath, target) {
  const lines = content.split("\n");
  const bodyLines = [];
  const checklist = [];
  let activeFence = null;
  let inChecklist = false;
  for (const line of lines) {
    const trimmed = line.trim();
    if (!inChecklist) {
      activeFence = updateFenceState(line, activeFence);
      if (activeFence === null && CHECKLIST_DIRECTIVE_RE.test(trimmed)) {
        inChecklist = true;
        continue;
      }
      bodyLines.push(line);
      continue;
    }
    if (trimmed === "") {
      continue;
    }
    const itemMatch = CHECKLIST_ITEM_RE.exec(trimmed);
    if (!itemMatch) {
      throw new Error(
        `Invalid checklist line in ${filePath} (target: ${target}): "${trimmed}"`
      );
    }
    checklist.push(itemMatch[1].trim());
  }
  const body = bodyLines.join("\n").trim();
  if (body.length === 0) {
    throw new Error(`Empty content block in ${filePath} (target: ${target})`);
  }
  return { target, body, checklist };
}
function splitTargetSections(content, filePath) {
  const lines = content.split("\n");
  const sections = [];
  const seenTargets = /* @__PURE__ */ new Set();
  const preambleLines = [];
  let activeFence = null;
  let current = null;
  for (const line of lines) {
    activeFence = updateFenceState(line, activeFence);
    const targetMatch = activeFence === null ? TARGET_DIRECTIVE_RE.exec(line.trim()) : null;
    if (targetMatch) {
      const rawTarget = targetMatch[1];
      const parsedTarget = DomainSchema.safeParse(rawTarget);
      if (!parsedTarget.success) {
        throw new Error(`Unknown target domain "${rawTarget}" in ${filePath}`);
      }
      const target = parsedTarget.data;
      if (seenTargets.has(target)) {
        throw new Error(`Duplicate target block "${target}" in ${filePath}`);
      }
      seenTargets.add(target);
      current = { target, lines: [] };
      sections.push(current);
      continue;
    }
    if (current) {
      current.lines.push(line);
    } else {
      preambleLines.push(line);
    }
  }
  if (sections.length > 0 && preambleLines.join("\n").trim().length > 0) {
    throw new Error(`Unexpected content before first <!-- target: ... --> block in ${filePath}`);
  }
  return sections.map((section) => ({
    target: section.target,
    raw: section.lines.join("\n")
  }));
}
function parseModuleContent(rawContent, filePath) {
  const normalized = rawContent.replace(/\r\n/g, "\n");
  let parsedMatter;
  try {
    parsedMatter = matter(normalized);
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err);
    throw new Error(`Failed to parse YAML frontmatter in ${filePath}: ${message}`);
  }
  const frontmatterResult = ModuleFrontmatterSchema.safeParse(parsedMatter.data);
  if (!frontmatterResult.success) {
    const details = frontmatterResult.error.issues.map((issue) => `${issue.path.join(".") || "(root)"}: ${issue.message}`).join("; ");
    throw new Error(`Invalid frontmatter in ${filePath}: ${details}`);
  }
  const frontmatter = frontmatterResult.data;
  const targetSections = splitTargetSections(parsedMatter.content, filePath);
  if (targetSections.length === 0) {
    if (frontmatter.domain === "bridge") {
      throw new Error(
        `Bridge module ${filePath} must declare at least one <!-- target: ... --> block`
      );
    }
    return {
      filePath,
      frontmatter,
      fragments: [splitBodyAndChecklist(parsedMatter.content, filePath, frontmatter.domain)]
    };
  }
  return {
    filePath,
    frontmatter,
    fragments: targetSections.map(
      (section) => splitBodyAndChecklist(section.raw, filePath, section.target)
    )
  };
}
function parseModuleFile(filePath) {
  return parseModuleContent(readFileSync(filePath, "utf8"), filePath);
}

// cli/src/core/catalog.ts
function compareText(a, b) {
  return a < b ? -1 : a > b ? 1 : 0;
}
function collectFiles(dir, predicate) {
  if (!existsSync(dir)) {
    return [];
  }
  const entries = readdirSync(dir, { withFileTypes: true }).sort(
    (a, b) => compareText(a.name, b.name)
  );
  const results = [];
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
function readCatalogVersion(rootDir) {
  const pkgPath = join(rootDir, "package.json");
  if (!existsSync(pkgPath)) {
    return "0.0.0";
  }
  try {
    const parsed = JSON.parse(readFileSync2(pkgPath, "utf8"));
    return typeof parsed.version === "string" && parsed.version.length > 0 ? parsed.version : "0.0.0";
  } catch {
    return "0.0.0";
  }
}
function parsePresetFile(filePath) {
  let raw;
  try {
    raw = yaml.load(readFileSync2(filePath, "utf8"));
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err);
    throw new Error(`Failed to parse YAML preset ${filePath}: ${message}`);
  }
  const result = PresetSchema.safeParse(raw);
  if (!result.success) {
    const details = result.error.issues.map((issue) => `${issue.path.join(".") || "(root)"}: ${issue.message}`).join("; ");
    throw new Error(`Invalid preset in ${filePath}: ${details}`);
  }
  return { filePath, config: result.data };
}
function loadCatalog(rootDir) {
  const resolvedRoot = resolve(rootDir);
  if (!existsSync(resolvedRoot)) {
    throw new Error(`Catalog root does not exist: ${resolvedRoot}`);
  }
  const moduleFiles = collectFiles(join(resolvedRoot, "modules"), (name) => name.endsWith(".md"));
  const presetFiles = collectFiles(
    join(resolvedRoot, "presets"),
    (name) => name.endsWith(".yaml") || name.endsWith(".yml")
  );
  const moduleMap = /* @__PURE__ */ new Map();
  for (const filePath of moduleFiles) {
    const mod = parseModuleFile(filePath);
    const existing = moduleMap.get(mod.frontmatter.id);
    if (existing) {
      throw new Error(
        `Duplicate module ID "${mod.frontmatter.id}" found in:
  - ${existing.filePath}
  - ${mod.filePath}`
      );
    }
    moduleMap.set(mod.frontmatter.id, mod);
  }
  const presetMap = /* @__PURE__ */ new Map();
  for (const filePath of presetFiles) {
    const preset = parsePresetFile(filePath);
    const existing = presetMap.get(preset.config.id);
    if (existing) {
      throw new Error(
        `Duplicate preset ID "${preset.config.id}" found in:
  - ${existing.filePath}
  - ${preset.filePath}`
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
  const presets = Array.from(presetMap.values()).sort(
    (a, b) => compareText(a.config.id, b.config.id)
  );
  const version = readCatalogVersion(resolvedRoot);
  return {
    rootDir: resolvedRoot,
    version,
    modules,
    presets,
    getModule(id) {
      return moduleMap.get(id);
    },
    getModulesByDomain(domain) {
      return modules.filter((mod) => mod.frontmatter.domain === domain);
    },
    getGroupsForDomain(domain) {
      const groupMinOrder = /* @__PURE__ */ new Map();
      for (const mod of modules) {
        if (mod.frontmatter.domain !== domain) continue;
        const current = groupMinOrder.get(mod.frontmatter.group);
        if (current === void 0 || mod.frontmatter.order < current) {
          groupMinOrder.set(mod.frontmatter.group, mod.frontmatter.order);
        }
      }
      return Array.from(groupMinOrder.entries()).sort((a, b) => a[1] - b[1] || compareText(a[0], b[0])).map(([group]) => group);
    },
    getPreset(id) {
      return presetMap.get(id);
    }
  };
}

// cli/src/core/form.ts
import yaml2 from "js-yaml";
import { z as z2 } from "zod";

// cli/src/core/generators.ts
import { existsSync as existsSync4, mkdirSync as mkdirSync2, readFileSync as readFileSync5, writeFileSync as writeFileSync2 } from "fs";
import { basename as basename2, join as join4, resolve as resolve4 } from "path";

// cli/src/core/groups.ts
var DOMAIN_SECTION_ORDER = [
  "ingestion",
  "warehouse",
  "serving",
  "consumption",
  "orchestration",
  "observability",
  "bridge",
  "git",
  "ops"
];
var DOMAIN_META = {
  ingestion: {
    id: "ingestion",
    label: "Ingestion",
    hint: DOMAIN_GUIDE_FILES.ingestion,
    description: "Penarikan data dari sumber ke raw/landing: engine, topologi, cadence, sumber, pola tarik, schema drift, & bad records.",
    guideFile: DOMAIN_GUIDE_FILES.ingestion,
    specFile: DOMAIN_SPEC_FILES.ingestion
  },
  warehouse: {
    id: "warehouse",
    label: "Warehouse & Transform",
    hint: DOMAIN_GUIDE_FILES.warehouse,
    description: "Arsitektur DWH (ETL/ELT, layering, modeling, topologi), storage engine, tool transformasi, tenancy, & SCD.",
    guideFile: DOMAIN_GUIDE_FILES.warehouse,
    specFile: DOMAIN_SPEC_FILES.warehouse
  },
  serving: {
    id: "serving",
    label: "Serving Layer",
    hint: DOMAIN_GUIDE_FILES.serving,
    description: "Topologi serving store, push cadence, DDL, retensi hot-window, target store, pusher, & strategi sync zero-downtime.",
    guideFile: DOMAIN_GUIDE_FILES.serving,
    specFile: DOMAIN_SPEC_FILES.serving
  },
  consumption: {
    id: "consumption",
    label: "Consumption (App & BI)",
    hint: DOMAIN_GUIDE_FILES.consumption,
    description: "Jalur akses ke Serving (Direct DB View vs Data API OpenAPI), isolasi role/RLS, target konsumen BI/App, & add-ons.",
    guideFile: DOMAIN_GUIDE_FILES.consumption,
    specFile: DOMAIN_SPEC_FILES.consumption
  },
  orchestration: {
    id: "orchestration",
    label: "Orchestration",
    hint: DOMAIN_GUIDE_FILES.orchestration,
    description: "Model eksekusi, DAG/Asset paradigm, engine orchestrator, trigger/sensor, parallelism/backfill, testing, & runtime.",
    guideFile: DOMAIN_GUIDE_FILES.orchestration,
    specFile: DOMAIN_SPEC_FILES.orchestration
  },
  observability: {
    id: "observability",
    label: "Observability & Monitoring",
    hint: DOMAIN_GUIDE_FILES.observability,
    description: "Instrumentasi run_id lintas tahap, telemetry/tracing, tabel audit ledger, sinyal data observability, & SLA/alerting.",
    guideFile: DOMAIN_GUIDE_FILES.observability,
    specFile: DOMAIN_SPEC_FILES.observability
  },
  bridge: {
    id: "bridge",
    label: "Bridges Lintas-Domain",
    hint: "Sinkronisasi Ingestion <-> DWH <-> Serving <-> Consumption <-> Ops",
    description: "Aturan berpasangan lintas-pipeline: disiplin Data Quality runtime, Governance & PII, Data Contract, serta Data Lineage.",
    guideFile: null,
    specFile: null
  },
  git: {
    id: "git",
    label: "Git & CI/CD",
    hint: DOMAIN_GUIDE_FILES.git,
    description: "Branching, skala tim/CODEOWNERS, strategi versioning, & mode Data CI (tanpa file SPEC).",
    guideFile: DOMAIN_GUIDE_FILES.git,
    specFile: null
  },
  ops: {
    id: "ops",
    label: "Infra & Ops",
    hint: DOMAIN_GUIDE_FILES.ops,
    description: "Topologi hosting VPS/Cloud/K8s, manajemen secret, & guardrail biaya/storage (tanpa file SPEC).",
    guideFile: DOMAIN_GUIDE_FILES.ops,
    specFile: null
  }
};
var GROUP_META = {
  // Ingestion
  "ingestion/engine": {
    title: "Tool / Engine Ingestion",
    description: "Engine penarikan data (dapat memilih lebih dari satu untuk multi-engine).",
    order: 10,
    multiple: true
  },
  "ingestion/topology": {
    title: "Arsitektur / Topologi Ingestion",
    description: "Bentuk aplikasi & isolasi runtime penarikan data.",
    order: 20,
    multiple: false
  },
  "ingestion/cadence": {
    title: "Model Jadwal Penarikan (Cadence)",
    description: "Jadwal seragam seluruh sumber atau berbeda per kelompok endpoint/modul.",
    order: 30,
    multiple: false
  },
  "ingestion/sources": {
    title: "Jenis Sumber Data",
    description: "Klasifikasi sumber data yang ditarik (bisa campuran dalam satu proyek).",
    order: 40,
    multiple: true
  },
  "ingestion/pattern": {
    title: "Pola Penarikan Data",
    description: "Strategi tarik data per resource/endpoint group.",
    order: 50,
    multiple: true
  },
  "ingestion/landing": {
    title: "Zona Pendaratan (Landing Zone)",
    description: "Langsung ke tabel raw DWH atau melalui Object Storage immutable.",
    order: 60,
    multiple: false
  },
  "ingestion/schema-drift": {
    title: "Kebijakan Perubahan Skema (Schema Drift)",
    description: "Sikap pipeline saat skema sumber berubah.",
    order: 70,
    multiple: false
  },
  "ingestion/bad-records": {
    title: "Penanganan Data Rusak (Bad Records)",
    description: "Batalkan seluruh batch atau alihkan baris cacat ke quarantine/DLQ.",
    order: 80,
    multiple: false
  },
  "ingestion/testing": {
    title: "Level Testing Ingestion (Pre-Deploy Dev & CI)",
    description: "Kedalaman unit test, mock HTTP, integration test Docker lokal, dan uji idempotency/backfill.",
    order: 90,
    multiple: false
  },
  // Warehouse
  "warehouse/paradigm": {
    title: "Paradigma Alur Transformasi",
    description: "Urutan Extract-Load-Transform (ELT push-down, ETL eksternal, atau Hybrid EtLT).",
    order: 10,
    multiple: false
  },
  "warehouse/layering": {
    title: "Arsitektur Layering Data",
    description: "Lapisan pematangan data di dalam DWH/Lakehouse.",
    order: 20,
    multiple: false
  },
  "warehouse/modeling": {
    title: "Paradigma Data Modeling",
    description: "Bentuk tabel analitik inti dan mart.",
    order: 30,
    multiple: false
  },
  "warehouse/topology": {
    title: "Topologi Proyek DWH",
    description: "Struktur monolitik per layer atau modular per domain bisnis.",
    order: 40,
    multiple: false
  },
  "warehouse/engine": {
    title: "Engine Storage DWH / Lakehouse",
    description: "Engine penyimpanan dan komputasi analitik utama.",
    order: 50,
    multiple: false
  },
  "warehouse/transform": {
    title: "Tool / Engine Transformasi",
    description: "Tool penulisan transformasi (dapat dikombinasikan, mis. dbt + Python).",
    order: 60,
    multiple: true
  },
  "warehouse/tenancy": {
    title: "Model Tenancy DWH",
    description: "Single-tenant internal atau multi-tenant dengan isolasi tenant_id.",
    order: 70,
    multiple: false
  },
  "warehouse/scd": {
    title: "Pola Historis Dimensi (SCD)",
    description: "Overwrite terbaru (SCD Type 1) atau simpan riwayat perubahan (SCD Type 2).",
    order: 80,
    multiple: false
  },
  "warehouse/testing": {
    title: "Level Testing Warehouse (Pre-Deploy Dev & CI)",
    description: "Kedalaman SQL unit test, uji kesetaraan incremental vs full-refresh, isolasi tenant, dan regression mart.",
    order: 90,
    multiple: false
  },
  // Serving
  "serving/topology": {
    title: "Topologi Serving Layer",
    description: "Serving DB terpisah, schema pada engine DWH yang sama, atau multi-store.",
    order: 10,
    multiple: false
  },
  "serving/cadence": {
    title: "Model Jadwal Push Serving",
    description: "Gelombang push seragam atau multi-cadence per kelompok tabel/mart.",
    order: 20,
    multiple: false
  },
  "serving/ddl": {
    title: "Pengelolaan DDL & Skema Serving",
    description: "Migrasi SQL berversi atau deklaratif dikelola loader.",
    order: 30,
    multiple: false
  },
  "serving/retention": {
    title: "Kebijakan Retensi Serving",
    description: "Simpan histori penuh atau jendela data panas (rolling hot window).",
    order: 40,
    multiple: false
  },
  "serving/store": {
    title: "Target Serving Store",
    description: "Penyimpanan baca untuk App dan BI (multi-select untuk polyglot serving).",
    order: 50,
    multiple: true
  },
  "serving/pusher": {
    title: "Tool / Engine Push (DWH -> Serving)",
    description: "Mekanisme transfer data matang dari DWH ke Serving Store.",
    order: 60,
    multiple: true
  },
  "serving/sync": {
    title: "Strategi Push / Sinkronisasi",
    description: "Pola pembaruan tabel serving secara zero-downtime dan idempoten.",
    order: 70,
    multiple: true
  },
  "serving/testing": {
    title: "Level Testing Serving (Pre-Deploy Dev & CI)",
    description: "Kedalaman uji loader, atomic swap/merge lokal, rollback *_prev, ghost records, dan anti-lock.",
    order: 80,
    multiple: false
  },
  // Consumption
  "consumption/access": {
    title: "Jalur Akses Utama ke Serving",
    description: "Direct Read-Only View dan/atau Backend Data API (OpenAPI) agar DB tidak terekspos.",
    order: 10,
    multiple: true
  },
  "consumption/isolation": {
    title: "Model Isolasi Akses Konsumen",
    description: "Pemisahan role/quota per konsumen atau isolasi baris multi-tenant (RLS/JWT).",
    order: 20,
    multiple: false
  },
  "consumption/targets": {
    title: "Target Konsumen (App & BI)",
    description: "Konsumen yang terhubung ke Serving Layer.",
    order: 30,
    multiple: true
  },
  "consumption/addons": {
    title: "Pelengkap Consumption (Opsional)",
    description: "Semantic layer, embedded analytics, atau scheduled file export.",
    order: 40,
    multiple: true
  },
  "consumption/testing": {
    title: "Level Testing Consumption (Pre-Deploy Dev & CI)",
    description: "Kedalaman uji kontrak view/OpenAPI, uji negatif hak akses/RLS, dan EXPLAIN ANALYZE jalur panas.",
    order: 50,
    multiple: false
  },
  // Orchestration
  "orchestration/execution": {
    title: "Model Eksekusi Orchestrator",
    description: "Compute di worker orchestrator, thin orchestrator + container, atau hybrid push-down.",
    order: 10,
    multiple: false
  },
  "orchestration/model": {
    title: "Paradigma Desain Pipeline",
    description: "Task-based DAG klasik atau Asset/Dataset-driven.",
    order: 20,
    multiple: false
  },
  "orchestration/engine": {
    title: "Engine Orchestrator",
    description: "Platform penjadwalan dan orkestrasi pipeline.",
    order: 30,
    multiple: false
  },
  "orchestration/trigger": {
    title: "Strategi Trigger & Sensor",
    description: "Pemicu eksekusi berdasarkan jadwal, event/file sensor, atau freshness aset.",
    order: 40,
    multiple: true
  },
  "orchestration/parallelism": {
    title: "Pola Parallelism & Backfill",
    description: "Eksekusi sekuensial sederhana atau dynamic fan-out terpartisi.",
    order: 50,
    multiple: false
  },
  "orchestration/runtime": {
    title: "Topologi Runtime Orchestrator",
    description: "Single-node VPS, multi-worker queue, atau Kubernetes/Managed Cloud.",
    order: 60,
    multiple: false
  },
  "orchestration/testing": {
    title: "Level Testing Orchestration (Pre-Deploy Dev & CI)",
    description: "Kedalaman DAG integrity test, verifikasi kebijakan pool/timeout, uji circuit breaker, dan dry-run backfill.",
    order: 70,
    multiple: false
  },
  // Observability
  "observability/telemetry": {
    title: "Stack Telemetry, Logging & Tracing",
    description: "Structured JSON logs, error tracking ber-PII scrub, atau Prometheus/Grafana/OpenTelemetry end-to-end.",
    order: 10,
    multiple: false
  },
  "observability/audit-ledger": {
    title: "Tabel Audit & Metadata Ledger",
    description: "Pencatatan ringkasan eksekusi, hasil DQ, dan status sync ke tabel terstruktur yang mudah di-query.",
    order: 20,
    multiple: false
  },
  "observability/data-signals": {
    title: "Sinyal Data & Infra Observability",
    description: "Sinyal deteksi silent data failure: SLA freshness, volume/schema drift, rekonsiliasi, & performa Serving/cost.",
    order: 30,
    multiple: true
  },
  "observability/alerting": {
    title: "Kebijakan SLA, Alerting & Runbook",
    description: "Notifikasi gagal dasar atau SLA/freshness miss bertingkat anti-spam dengan tautan runbook.",
    order: 40,
    multiple: false
  },
  // Bridges
  "bridge/quality": {
    title: "Disiplin Data Quality & Testing",
    description: "Kedalaman uji data, freshness, anomaly detection, dan rekonsiliasi lintas-pipeline.",
    order: 10,
    multiple: false
  },
  "bridge/pii": {
    title: "Governance, PII & Data Privacy",
    description: "Kebijakan penanganan data pribadi sensitif dari Ingestion hingga Consumption.",
    order: 20,
    multiple: false
  },
  "bridge/contract": {
    title: "Data Contract & Schema Evolution",
    description: "Kontrak pragmatis di hilir atau kontrak ketat tervalidasi CI end-to-end.",
    order: 30,
    multiple: false
  },
  "bridge/lineage": {
    title: "Data Lineage & Catalog",
    description: "Lineage bawaan tool atau Data Catalog pusat (OpenLineage).",
    order: 40,
    multiple: false
  },
  // Git
  "git/branching": {
    title: "Strategi Branching",
    description: "Alur branch pengembangan hingga rilis produksi.",
    order: 10,
    multiple: false
  },
  "git/team": {
    title: "Skala Tim & Alur PR",
    description: "Solo ringan atau multi-role dengan CODEOWNERS lintas DE/AE/Consumer.",
    order: 20,
    multiple: false
  },
  "git/versioning": {
    title: "Strategi Tag Versioning",
    description: "Tag tunggal monorepo atau scoped per micro-app/unit.",
    order: 30,
    multiple: false
  },
  "git/data-ci": {
    title: "Strategi Data CI di Pull Request",
    description: "Static lint + unit test lokal atau Slim CI / ephemeral PR schema.",
    order: 40,
    multiple: false
  },
  // Ops
  "ops/hosting": {
    title: "Topologi Infrastruktur & Hosting",
    description: "VPS Docker Compose, Cloud Managed Hybrid, atau Kubernetes Cluster.",
    order: 10,
    multiple: false
  },
  "ops/secrets": {
    title: "Manajemen Secret",
    description: "Pengelolaan kredensial sumber, DWH, Serving, dan PII salt per environment.",
    order: 20,
    multiple: false
  },
  "ops/cost": {
    title: "Disiplin Biaya & Storage Lifecycle",
    description: "Guard resource/disk VPS atau FinOps biaya query/storage cloud.",
    order: 30,
    multiple: false
  }
};
function getGroupMeta(domain, group) {
  const key = `${domain}/${group}`;
  const found = GROUP_META[key];
  if (found) {
    return found;
  }
  const title = group.split(/[-_]/).filter(Boolean).map((part) => part.charAt(0).toUpperCase() + part.slice(1)).join(" ");
  return {
    title,
    description: `Pilihan untuk grup ${key}.`,
    order: 999,
    multiple: group === "addons"
  };
}
function isMultiSelectGroup(domain, group) {
  return getGroupMeta(domain, group).multiple;
}
function sortGroupNames(domain, groups) {
  return [...groups].sort((a, b) => {
    const orderDiff = getGroupMeta(domain, a).order - getGroupMeta(domain, b).order;
    if (orderDiff !== 0) return orderDiff;
    return a.localeCompare(b, "en");
  });
}
var CAPABILITY_LABELS = {
  "ingest:python": "Engine Ingestion Python (Custom / dlt)",
  "ingest:code": "Engine Ingestion Code-First",
  "ingest:sql-cli": "Engine Ingestion SQL/CLI Native Load",
  "ingest:platform": "Engine Ingestion Platform (Airbyte)",
  "ingest:cdc-capable": "Engine Ingestion Berkemampuan CDC (CDC Engine / Airbyte)",
  "ingest:spark": "Engine Ingestion PySpark",
  "ingest:per-resource-dispatch": "Topologi Ingestion Modular atau Isolated Extractors",
  "source:event-stream": "Sumber Event / Message Stream",
  "landing:object-storage": "Object Storage Landing Zone (S3/GCS/MinIO)",
  "transform:sql-pushdown": "Tool Transformasi SQL Push-Down (dbt / SQLMesh / Pure SQL / PySpark)",
  "transform:external-compute": "Tool Transformasi External Compute (Python DataFrame / PySpark)",
  "dwh:postgres": "Storage Engine PostgreSQL DWH",
  "dwh:duckdb": "Storage Engine DuckDB",
  "dwh:clickhouse": "Storage Engine ClickHouse",
  "dwh:bigquery": "Storage Engine BigQuery",
  "dwh:snowflake": "Storage Engine Snowflake",
  "dwh:lakehouse": "Storage Engine Open Lakehouse (Iceberg/Delta)",
  "dwh:sql": "Storage Engine DWH Berbasis SQL",
  "dwh:vps": "Storage Engine Self-Hosted VPS",
  "dwh:cloud": "Storage Engine Cloud Managed",
  "tenancy:single": "Model Single-Tenant",
  "tenancy:multi": "Model Multi-Tenant",
  "serving:dedicated": "Serving Store Terpisah",
  "serving:same-engine": "Serving Schema pada Engine DWH yang Sama",
  "serving:multi-store": "Polyglot / Multi-Store Serving",
  "serving-store:postgres": "Target PostgreSQL Serving",
  "serving-store:clickhouse": "Target ClickHouse Serving",
  "serving-store:redis": "Target Redis / Valkey",
  "serving-store:direct-dwh": "Target Direct DWH Serving",
  "serving-store:file-export": "Target File / Object Storage Export"
};
function formatRequirementLabel(ref) {
  return CAPABILITY_LABELS[ref] ?? `\`${ref}\``;
}

// cli/src/core/paths.ts
import { existsSync as existsSync2, readFileSync as readFileSync3 } from "fs";
import { dirname, join as join2, resolve as resolve2 } from "path";
import { fileURLToPath } from "url";
var PACKAGE_NAME = "data-playbook";
function isDataPlaybookRoot(dir) {
  const pkgPath = join2(dir, "package.json");
  if (!existsSync2(pkgPath)) {
    return false;
  }
  try {
    const parsed = JSON.parse(readFileSync3(pkgPath, "utf8"));
    return parsed.name === PACKAGE_NAME;
  } catch {
    return false;
  }
}
function resolvePackageRoot(fromUrl = import.meta.url) {
  let current = dirname(fileURLToPath(fromUrl));
  while (true) {
    if (isDataPlaybookRoot(current)) {
      return current;
    }
    const parent = resolve2(current, "..");
    if (parent === current) {
      throw new Error(`Could not locate ${PACKAGE_NAME} package root from ${fromUrl}`);
    }
    current = parent;
  }
}
function getPackagePaths(rootDir = resolvePackageRoot()) {
  const root = resolve2(rootDir);
  const templatesDir = join2(root, "templates");
  return {
    root,
    modulesDir: join2(root, "modules"),
    presetsDir: join2(root, "presets"),
    templatesDir,
    specTemplatesDir: join2(templatesDir, "spec"),
    packageJsonPath: join2(root, "package.json")
  };
}

// cli/src/core/spec-templates.ts
import { existsSync as existsSync3, mkdirSync, readFileSync as readFileSync4, writeFileSync } from "fs";
import { basename, join as join3, resolve as resolve3 } from "path";
function normalizeSpecDir(specDir) {
  const posix = (specDir ?? "docs/spec").replace(/\\/g, "/").replace(/^\.\//, "").replace(/\/+$/, "");
  return posix.length > 0 ? posix : "docs/spec";
}
function normalizeOutDirForTemplate(outDir) {
  const posix = (outDir ?? "docs/guide").replace(/\\/g, "/").replace(/^\.\//, "").replace(/\/+$/, "");
  return posix.length > 0 ? posix : "docs/guide";
}
function renderTemplate(raw, replacements) {
  let rendered = raw.replace(/\r\n/g, "\n");
  for (const [token, value] of Object.entries(replacements)) {
    rendered = rendered.split(token).join(value);
  }
  return rendered.endsWith("\n") ? rendered : `${rendered}
`;
}
function resolveActiveSpecDomains(domains) {
  if (!domains || domains.length === 0) {
    return [...SPEC_DOMAINS];
  }
  const activeSet = new Set(domains);
  return SPEC_DOMAINS.filter((d) => activeSet.has(d) && isSpecDomain(d));
}
function writeSpecTemplates(options) {
  const resolvedRoot = resolve3(options.projectRoot);
  const specDir = normalizeSpecDir(options.specDir);
  const outDir = normalizeOutDirForTemplate(options.outDir);
  const specDirPath = resolve3(resolvedRoot, specDir);
  const projectName = options.projectName ?? basename(resolvedRoot);
  const specTemplatesDir = options.templatesDir ? join3(resolve3(options.templatesDir), "spec") : getPackagePaths().specTemplatesDir;
  const activeSpecDomains = resolveActiveSpecDomains(options.domains);
  const specIndexLinks = activeSpecDomains.map((domain) => {
    const specFile = getSpecFilename(domain);
    const guideFile = DOMAIN_META[domain].guideFile;
    return `- [${specFile}](./${specFile}) <-> \`${outDir}/${guideFile}\` (${DOMAIN_META[domain].label})`;
  }).join("\n");
  const replacements = {
    "{{PROJECT_NAME}}": projectName,
    "{{OUT_DIR}}": outDir,
    "{{SPEC_DIR}}": specDir,
    "{{SPEC_INDEX_LINKS}}": specIndexLinks.length > 0 ? specIndexLinks : "- *(tidak ada domain data inti aktif \u2014 hanya panduan aturan)*"
  };
  mkdirSync(specDirPath, { recursive: true });
  const filesToWrite = [
    { templateName: `${PROJECT_SPEC_FILENAME}.tmpl`, targetName: PROJECT_SPEC_FILENAME },
    ...activeSpecDomains.map((domain) => {
      const filename = getSpecFilename(domain);
      return { templateName: `${filename}.tmpl`, targetName: filename };
    })
  ];
  const created = [];
  const overwritten = [];
  const skipped = [];
  for (const item of filesToWrite) {
    const targetPath = join3(specDirPath, item.targetName);
    const existed = existsSync3(targetPath);
    if (existed && !options.force) {
      skipped.push(targetPath);
      continue;
    }
    const templatePath = join3(specTemplatesDir, item.templateName);
    const raw = readFileSync4(templatePath, "utf8");
    const content = renderTemplate(raw, replacements);
    writeFileSync(targetPath, content, "utf8");
    if (existed) {
      overwritten.push(targetPath);
    } else {
      created.push(targetPath);
    }
  }
  return { specDirPath, created, overwritten, skipped };
}

// cli/src/core/generators.ts
var MANIFEST_FILENAME = ".guides.json";
var AGENTS_FILENAME = "AGENTS.md";
function normalizeOutDir(outDir) {
  const posix = outDir.replace(/\\/g, "/").replace(/^\.\//, "").replace(/\/+$/, "");
  return posix.length > 0 ? posix : "docs/guide";
}
function writeGeneratedGuides(projectRoot, outDir, guides) {
  const normalizedOut = normalizeOutDir(outDir);
  const outDirPath = resolve4(projectRoot, normalizedOut);
  mkdirSync2(outDirPath, { recursive: true });
  const written = [];
  const unchanged = [];
  for (const guide of guides) {
    const filePath = join4(outDirPath, guide.filename);
    if (existsSync4(filePath)) {
      const existing = readFileSync5(filePath, "utf8").replace(/\r\n/g, "\n");
      if (existing === guide.content) {
        unchanged.push(filePath);
        continue;
      }
    }
    writeFileSync2(filePath, guide.content, "utf8");
    written.push(filePath);
  }
  return { outDirPath, written, unchanged };
}
function writeManifest(projectRoot, manifest) {
  const activeSet = new Set(manifest.domains);
  const normalized = GuidesManifestSchema.parse({
    ...manifest,
    outDir: normalizeOutDir(manifest.outDir),
    specDir: normalizeSpecDir(manifest.specDir),
    domains: DOMAINS.filter((d) => activeSet.has(d))
  });
  const manifestPath = join4(resolve4(projectRoot), MANIFEST_FILENAME);
  writeFileSync2(manifestPath, `${JSON.stringify(normalized, null, 2)}
`, "utf8");
  return manifestPath;
}
function readManifest(projectRoot) {
  const manifestPath = join4(resolve4(projectRoot), MANIFEST_FILENAME);
  if (!existsSync4(manifestPath)) {
    return null;
  }
  let parsed;
  try {
    parsed = JSON.parse(readFileSync5(manifestPath, "utf8"));
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err);
    throw new Error(`Invalid JSON in ${manifestPath}: ${message}`);
  }
  const result = GuidesManifestSchema.safeParse(parsed);
  if (!result.success) {
    const details = result.error.issues.map((issue) => `${issue.path.join(".") || "(root)"}: ${issue.message}`).join("; ");
    throw new Error(`Invalid manifest schema in ${manifestPath}: ${details}`);
  }
  return result.data;
}
function renderAgentsMd(options) {
  const templatePath = options.templatePath ?? join4(getPackagePaths().templatesDir, "AGENTS.md.tmpl");
  const template = readFileSync5(templatePath, "utf8").replace(/\r\n/g, "\n");
  const normalizedOut = normalizeOutDir(options.outDir);
  const normalizedSpec = normalizeSpecDir(options.specDir);
  const activeSet = new Set(options.domains);
  const orderedDomains = DOMAINS.filter((d) => activeSet.has(d));
  const pairedTableRows = orderedDomains.map((domain) => {
    const label = DOMAIN_META[domain].label;
    const guideFile = getGuideFilename(domain);
    const guideCell = `[${guideFile}](./${normalizedOut}/${guideFile})`;
    const specCell = isSpecDomain(domain) ? `[${getSpecFilename(domain)}](./${normalizedSpec}/${getSpecFilename(domain)})` : "*(tanpa SPEC \u2014 aturan murni)*";
    return `| **${label}** | ${specCell} | ${guideCell} |`;
  }).join("\n");
  const replacements = {
    "{{PROJECT_NAME}}": options.projectName ?? "data-project",
    "{{SPEC_DIR}}": normalizedSpec,
    "{{OUT_DIR}}": normalizedOut,
    "{{PAIRED_TABLE_ROWS}}": pairedTableRows,
    "{{CATALOG_VERSION}}": options.catalogVersion
  };
  let rendered = template;
  for (const [token, value] of Object.entries(replacements)) {
    rendered = rendered.split(token).join(value);
  }
  return rendered.endsWith("\n") ? rendered : `${rendered}
`;
}
function writeAgentsMd(projectRoot, options) {
  const resolvedRoot = resolve4(projectRoot);
  const targetPath = join4(resolvedRoot, AGENTS_FILENAME);
  const existed = existsSync4(targetPath);
  if (existed && !options.force) {
    return { path: targetPath, status: "skipped" };
  }
  const content = renderAgentsMd({
    ...options,
    projectName: options.projectName ?? basename2(resolvedRoot)
  });
  writeFileSync2(targetPath, content, "utf8");
  return {
    path: targetPath,
    status: existed ? "overwritten" : "created"
  };
}

// cli/src/core/form.ts
var YamlFormConfigSchema = z2.object({
  preset: z2.string().trim().nullable().optional(),
  domains: z2.array(DomainSchema).optional(),
  modules: z2.array(z2.string().trim().min(1)).optional(),
  out_dir: z2.string().trim().min(1).optional(),
  outDir: z2.string().trim().min(1).optional(),
  spec_dir: z2.string().trim().min(1).optional(),
  specDir: z2.string().trim().min(1).optional()
}).strict();
function getInitialSelection(catalog, presetId) {
  if (presetId) {
    const preset = catalog.getPreset(presetId);
    if (!preset) {
      const available = catalog.presets.map((p) => p.config.id).join(", ");
      throw new Error(`Unknown preset "${presetId}". Available presets: ${available}`);
    }
    return {
      preset: preset.config.id,
      domains: new Set(preset.config.domains),
      modules: new Set(preset.config.modules)
    };
  }
  return {
    preset: null,
    domains: new Set(DOMAINS),
    modules: /* @__PURE__ */ new Set()
  };
}
function formatModuleNotes(mod) {
  const notes = [];
  if (mod.frontmatter.requires.length > 0) {
    const reqs = mod.frontmatter.requires.map(formatRequirementLabel).join(", ");
    notes.push(`Syarat: ${reqs}`);
  }
  if (mod.frontmatter.auto_include.length > 0) {
    const autos = mod.frontmatter.auto_include.map((id) => `\`${id}\``).join(", ");
    notes.push(`Otomatis tambah: ${autos}`);
  }
  return notes.length > 0 ? ` *(${notes.join(" | ")})*` : "";
}
function generateMarkdownForm(catalog, options = {}) {
  const outDir = normalizeOutDir(options.outDir ?? "docs/guide");
  const specDir = normalizeSpecDir(options.specDir ?? "docs/spec");
  const initial = getInitialSelection(catalog, options.presetId);
  const lines = [
    `<!-- data-playbook-form:md | catalog v${catalog.version} -->`,
    `<!-- Dihasilkan otomatis dari katalog data-playbook (${catalog.modules.length} modul, ${catalog.presets.length} preset). -->`,
    "",
    "# Formulir Pemilihan Standar Proyek Data Engineering (`data-playbook`)",
    "",
    "Gunakan dokumen ini untuk memetakan keputusan arsitektur dari `docs/spec/*.md` menjadi pilihan modul `data-playbook` sebelum mengompilasi panduan teknis (`docs/guide/*_GUIDE.md`).",
    "",
    "## Cara Menggunakan Formulir Ini",
    "",
    "1. Tentukan **Domain Aktif** dan centang opsi yang disepakati dengan mengubah `- [ ]` menjadi `- [x]`.",
    "2. Untuk mulai cepat dari preset, jalankan `pnpm dlx github:Ardiyanto24/data-playbook form --preset <id>` lalu sesuaikan seperlunya.",
    "3. Uji kompatibilitas dan pratinjau file yang akan dibuat (tanpa menulis file ke disk):",
    "   ```bash",
    "   pnpm dlx github:Ardiyanto24/data-playbook init --config PLAYBOOK_FORM.md --dry-run",
    "   ```",
    "4. Setelah valid, kompilasi panduan ke proyek:",
    "   ```bash",
    "   pnpm dlx github:Ardiyanto24/data-playbook init --config PLAYBOOK_FORM.md",
    "   ```",
    "",
    "---",
    "",
    "## Pengaturan Proyek",
    "",
    "Edit nilai di dalam backtick jika berbeda dari default:",
    "",
    `- out_dir: \`${outDir}\``,
    `- spec_dir: \`${specDir}\``,
    `- preset: \`${initial.preset ?? ""}\` *(opsional: isi ID preset hanya jika tidak mencentang modul manual di bawah)*`,
    "",
    "---",
    "",
    "## Referensi Preset Cepat",
    "",
    "| Preset ID | Domain Aktif | Ringkasan Stack |",
    "|---|---|---|"
  ];
  for (const preset of catalog.presets) {
    lines.push(
      `| \`${preset.config.id}\` | ${preset.config.domains.join(", ")} | ${preset.config.description} |`
    );
  }
  lines.push(
    "",
    "---",
    "",
    "## Domain Aktif",
    "",
    "Centang domain yang digunakan proyek ini. Modul `_core` setiap domain aktif otomatis disertakan saat kompilasi.",
    ""
  );
  for (const domain of DOMAINS) {
    const meta = DOMAIN_META[domain];
    const mark = initial.domains.has(domain) ? "x" : " ";
    const specBadge = meta.specFile ? ` + \`${meta.specFile}\`` : " *(aturan murni)*";
    lines.push(`- [${mark}] \`${domain}\` **${meta.label}** (\`${meta.hint}\`${specBadge}): ${meta.description}`);
  }
  let sectionNum = 1;
  for (const domain of DOMAIN_SECTION_ORDER) {
    const domainMeta = DOMAIN_META[domain];
    const groups = sortGroupNames(
      domain,
      catalog.getGroupsForDomain(domain).filter((g) => g !== "_core")
    );
    if (groups.length === 0) continue;
    lines.push("", "---", "", `## ${sectionNum}. ${domainMeta.label}`, "");
    sectionNum += 1;
    if (domain === "bridge") {
      lines.push(
        "Pilih bagian ini bila proyek memakai minimal 2 domain data inti. Modul `bridges/conventions/_core` otomatis disertakan bila ada bridge aktif."
      );
    } else {
      const specInfo = domainMeta.specFile ? ` Pasangan spesifikasi proyek: \`${specDir}/${domainMeta.specFile}\`.` : " Domain ini murni aturan teknis (tanpa file SPEC).";
      lines.push(
        `Modul wajib \`${domain}/_core\` otomatis ikut saat domain \`${domain}\` aktif. Output: \`${domainMeta.guideFile}\`.${specInfo}`
      );
    }
    for (const group of groups) {
      const groupMeta = getGroupMeta(domain, group);
      const mods = catalog.getModulesByDomain(domain).filter((m) => m.frontmatter.group === group);
      if (mods.length === 0) continue;
      const modeLabel = groupMeta.multiple ? "Pilih 0 atau lebih" : "Pilih 1";
      lines.push("", `### ${groupMeta.title} (${modeLabel})`, "", `${groupMeta.description}`, "");
      for (const mod of mods) {
        const mark = initial.modules.has(mod.frontmatter.id) ? "x" : " ";
        const notes = formatModuleNotes(mod);
        lines.push(
          `- [${mark}] \`${mod.frontmatter.id}\` **${mod.frontmatter.title}**: ${mod.frontmatter.description}${notes}`
        );
      }
    }
  }
  lines.push(
    "",
    "---",
    "",
    "## Catatan Diskusi Tim (Opsional)",
    "",
    "Bagian ini diabaikan oleh CLI. Gunakan untuk mencatat pengecualian khusus untuk `AGENTS.md` atau catatan lintas tim.",
    "",
    "- Pengecualian atau override khusus untuk `AGENTS.md`:",
    ""
  );
  return lines.join("\n");
}
function generateYamlForm(catalog, options = {}) {
  const outDir = normalizeOutDir(options.outDir ?? "docs/guide");
  const specDir = normalizeSpecDir(options.specDir ?? "docs/spec");
  const initial = getInitialSelection(catalog, options.presetId);
  const lines = [
    `# data-playbook-form:yaml | catalog v${catalog.version}`,
    `# Dihasilkan otomatis dari katalog data-playbook (${catalog.modules.length} modul, ${catalog.presets.length} preset).`,
    "# Cara pakai:",
    "#   1. Hapus tanda komentar (#) pada modul yang ingin dipakai (atau isi field preset).",
    "#   2. Preview: pnpm dlx github:Ardiyanto24/data-playbook init --config playbook.form.yaml --dry-run",
    "#   3. Compile: pnpm dlx github:Ardiyanto24/data-playbook init --config playbook.form.yaml",
    "",
    `out_dir: ${outDir}`,
    `spec_dir: ${specDir}`,
    "",
    "# Opsional: isi salah satu preset di bawah jika tidak memilih modules manual:",
    ...catalog.presets.map((p) => `#   - ${p.config.id}: ${p.config.description}`),
    `preset: ${initial.preset ? initial.preset : "null"}`,
    "",
    "domains:"
  ];
  for (const domain of DOMAINS) {
    const prefix = initial.domains.has(domain) ? "  - " : "  # - ";
    lines.push(`${prefix}${domain} # ${DOMAIN_META[domain].hint}`);
  }
  lines.push("", "modules:");
  for (const domain of DOMAIN_SECTION_ORDER) {
    const domainMeta = DOMAIN_META[domain];
    const groups = sortGroupNames(
      domain,
      catalog.getGroupsForDomain(domain).filter((g) => g !== "_core")
    );
    if (groups.length === 0) continue;
    lines.push("", `  # === ${domainMeta.label} ===`);
    for (const group of groups) {
      const groupMeta = getGroupMeta(domain, group);
      const mods = catalog.getModulesByDomain(domain).filter((m) => m.frontmatter.group === group);
      if (mods.length === 0) continue;
      const modeLabel = groupMeta.multiple ? "multi-select" : "pilih 1";
      lines.push(`  # ${groupMeta.title} (${modeLabel})`);
      for (const mod of mods) {
        const prefix = initial.modules.has(mod.frontmatter.id) ? "  - " : "  # - ";
        const reqSuffix = mod.frontmatter.requires.length > 0 ? ` [syarat: ${mod.frontmatter.requires.join(", ")}]` : "";
        lines.push(`${prefix}${mod.frontmatter.id} # ${mod.frontmatter.title}${reqSuffix}`);
      }
    }
  }
  lines.push("");
  return lines.join("\n");
}
function stripFencedCodeBlocks(content) {
  const lines = content.replace(/\r\n/g, "\n").split("\n");
  const out = [];
  let inFence = false;
  for (const line of lines) {
    if (/^\s*```/.test(line)) {
      inFence = !inFence;
      continue;
    }
    if (!inFence) {
      out.push(line);
    }
  }
  return out.join("\n");
}
function parseMarkdownForm(content, sourceLabel) {
  const cleaned = stripFencedCodeBlocks(content);
  const lines = cleaned.split("\n");
  let outDir;
  let specDir;
  let preset = null;
  const domains = [];
  const modules = [];
  const domainSet = new Set(DOMAINS);
  const settingRe = /^-\s+(out_dir|spec_dir|preset)\s*:\s*`([^`]*)`/i;
  const checkedItemRe = /^-\s+\[[xX]\]\s+`([^`]+)`/;
  for (const rawLine of lines) {
    const line = rawLine.trim();
    const settingMatch = settingRe.exec(line);
    if (settingMatch) {
      const key = settingMatch[1].toLowerCase();
      const value = settingMatch[2].trim();
      if (key === "out_dir" && value.length > 0) {
        outDir = normalizeOutDir(value);
      } else if (key === "spec_dir" && value.length > 0) {
        specDir = normalizeSpecDir(value);
      } else if (key === "preset" && value.length > 0 && value.toLowerCase() !== "null") {
        preset = value;
      }
      continue;
    }
    const checkMatch = checkedItemRe.exec(line);
    if (checkMatch) {
      const token = checkMatch[1].trim();
      if (domainSet.has(token)) {
        if (!domains.includes(token)) {
          domains.push(token);
        }
      } else if (token.includes("/")) {
        if (!modules.includes(token)) {
          modules.push(token);
        }
      }
    }
  }
  if (domains.length === 0 && !preset) {
    throw new Error(
      `Formulir Markdown ${sourceLabel} tidak memiliki domain yang dicentang (- [x] \`domain\`) maupun preset.`
    );
  }
  return {
    format: "md",
    preset,
    domains,
    modules,
    outDir,
    specDir
  };
}
function parseYamlForm(content, sourceLabel) {
  let raw;
  try {
    raw = yaml2.load(content);
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err);
    throw new Error(`Gagal membaca YAML di ${sourceLabel}: ${msg}`);
  }
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) {
    throw new Error(`Isi ${sourceLabel} harus berupa objek YAML yang valid.`);
  }
  const parsed = YamlFormConfigSchema.safeParse(raw);
  if (!parsed.success) {
    const issues = parsed.error.issues.map((i) => `${i.path.join(".") || "root"}: ${i.message}`).join("; ");
    throw new Error(`Konfigurasi form tidak valid di ${sourceLabel}: ${issues}`);
  }
  const data = parsed.data;
  const preset = data.preset && data.preset.length > 0 ? data.preset : null;
  const domains = data.domains ?? [];
  const modules = data.modules ?? [];
  if (domains.length === 0 && !preset) {
    throw new Error(
      `Konfigurasi YAML ${sourceLabel} harus mengisi minimal satu item di "domains" atau menentukan "preset".`
    );
  }
  const rawOutDir = data.out_dir ?? data.outDir;
  const rawSpecDir = data.spec_dir ?? data.specDir;
  return {
    format: "yaml",
    preset,
    domains,
    modules,
    outDir: rawOutDir ? normalizeOutDir(rawOutDir) : void 0,
    specDir: rawSpecDir ? normalizeSpecDir(rawSpecDir) : void 0
  };
}
function parseFormConfig(filePath, content) {
  const lower = filePath.toLowerCase();
  const isMd = lower.endsWith(".md") || lower.endsWith(".markdown") || content.includes("data-playbook-form:md");
  if (isMd) {
    return parseMarkdownForm(content, filePath);
  }
  return parseYamlForm(content, filePath);
}

// cli/src/core/web-form.ts
function buildCatalogPayload(catalog) {
  const sections = [];
  let sectionIdx = 1;
  for (const domain of DOMAIN_SECTION_ORDER) {
    const domainMeta = DOMAIN_META[domain];
    const groupNames = sortGroupNames(
      domain,
      catalog.getGroupsForDomain(domain).filter((g) => g !== "_core")
    );
    const groups = [];
    for (const group of groupNames) {
      const groupMeta = getGroupMeta(domain, group);
      const mods = catalog.getModulesByDomain(domain).filter((m) => m.frontmatter.group === group).map((m) => ({
        id: m.frontmatter.id,
        domain: m.frontmatter.domain,
        group: m.frontmatter.group,
        title: m.frontmatter.title,
        description: m.frontmatter.description,
        order: m.frontmatter.order,
        provides: [...m.frontmatter.provides],
        requires: [...m.frontmatter.requires],
        conflicts: [...m.frontmatter.conflicts],
        auto_include: [...m.frontmatter.auto_include]
      }));
      if (mods.length === 0) continue;
      groups.push({
        key: `${domain}/${group}`,
        domain,
        group,
        title: groupMeta.title,
        description: groupMeta.description,
        multiple: groupMeta.multiple,
        modules: mods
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
      groups
    });
    sectionIdx += 1;
  }
  const allModules = catalog.modules.map((m) => ({
    id: m.frontmatter.id,
    domain: m.frontmatter.domain,
    group: m.frontmatter.group,
    title: m.frontmatter.title,
    description: m.frontmatter.description,
    order: m.frontmatter.order,
    provides: [...m.frontmatter.provides],
    requires: [...m.frontmatter.requires],
    conflicts: [...m.frontmatter.conflicts],
    auto_include: [...m.frontmatter.auto_include]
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
      modules: [...p.config.modules]
    })),
    sections,
    allModules
  };
}
function safeJsonForScriptTag(value) {
  return JSON.stringify(value).replace(/</g, "\\u003c").replace(/>/g, "\\u003e").replace(/&/g, "\\u0026").replace(/\u2028/g, "\\u2028").replace(/\u2029/g, "\\u2029");
}
function generateWebFormHtml(catalog) {
  const payload = buildCatalogPayload(catalog);
  const nonCoreCount = catalog.modules.filter((m) => m.frontmatter.group !== "_core").length;
  const serialized = safeJsonForScriptTag(payload);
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

// cli/src/ui/format.ts
import pc from "picocolors";
var defaultIO = {
  stdout: (text2) => process.stdout.write(`${text2}
`),
  stderr: (text2) => process.stderr.write(`${text2}
`)
};
function heading(title) {
  return pc.bold(pc.cyan(title));
}
function subheading(title) {
  return pc.bold(title);
}
function success(text2) {
  return `${pc.green("\u2713")} ${text2}`;
}
function info(text2) {
  return `${pc.blue("i")} ${text2}`;
}
function warn(text2) {
  return `${pc.yellow("!")} ${text2}`;
}
function error(text2) {
  return `${pc.red("\u2717")} ${text2}`;
}
function dim(text2) {
  return pc.dim(text2);
}
function formatResolutionErrors(errors) {
  return errors.map((e) => `  ${pc.red("\u2022")} [${e.code}] ${e.message}`).join("\n");
}
function formatValidationIssues(issues) {
  return issues.map((issue) => {
    const badge = issue.severity === "error" ? pc.red("ERROR") : pc.yellow("WARN");
    return `  ${badge} [${issue.code}] ${issue.filePath}
    ${issue.message}`;
  }).join("\n");
}

// cli/src/commands/form.ts
var DEFAULT_FILENAMES = {
  md: "PLAYBOOK_FORM.md",
  yaml: "playbook.form.yaml",
  web: "playbook-form.html"
};
function parseFormat(raw) {
  const normalized = (raw ?? "md").trim().toLowerCase();
  if (normalized === "md" || normalized === "markdown") return "md";
  if (normalized === "yaml" || normalized === "yml") return "yaml";
  if (normalized === "web" || normalized === "html") return "web";
  return null;
}
function runForm(options = {}) {
  const io = options.io ?? defaultIO;
  const projectRoot = options.projectRoot ?? process.cwd();
  const format = parseFormat(options.format);
  if (!format) {
    io.stderr(
      error(`Format form tidak dikenal "${options.format}". Gunakan salah satu: md, yaml, web.`)
    );
    return 1;
  }
  const catalogDir = options.catalogDir ?? process.env.DATA_PLAYBOOK_CATALOG ?? resolvePackageRoot();
  const catalog = loadCatalog(catalogDir);
  const targetRel = options.out?.trim() || DEFAULT_FILENAMES[format];
  const targetPath = resolve5(projectRoot, targetRel);
  if (existsSync5(targetPath) && !options.force) {
    io.stderr(
      error(
        `File ${targetRel} sudah ada. Gunakan --force untuk menimpa atau tentukan path lain lewat --out.`
      )
    );
    return 1;
  }
  let content;
  try {
    if (format === "md") {
      content = generateMarkdownForm(catalog, {
        presetId: options.preset ?? null,
        outDir: options.guideOut,
        specDir: options.specDir
      });
    } else if (format === "yaml") {
      content = generateYamlForm(catalog, {
        presetId: options.preset ?? null,
        outDir: options.guideOut,
        specDir: options.specDir
      });
    } else {
      content = generateWebFormHtml(catalog);
    }
  } catch (err) {
    io.stderr(error(err instanceof Error ? err.message : String(err)));
    return 1;
  }
  mkdirSync3(dirname2(targetPath), { recursive: true });
  writeFileSync3(targetPath, content, "utf8");
  const lines = [
    heading("data-playbook form created"),
    success(`Written ${targetPath} (${format.toUpperCase()}, catalog v${catalog.version})`)
  ];
  if (format === "web") {
    lines.push(info(`Buka ${targetRel} di browser untuk memilih kombinasi aturan secara visual.`));
  } else {
    lines.push(
      info(`Diskusikan & isi opsi di ${targetRel}, lalu pratinjau dengan:`),
      `  pnpm dlx github:Ardiyanto24/data-playbook init --config ${targetRel} --dry-run`
    );
  }
  io.stdout(lines.join("\n"));
  return 0;
}

// cli/src/commands/init.ts
import { existsSync as existsSync6, readFileSync as readFileSync6 } from "fs";
import { resolve as resolve6 } from "path";

// cli/src/core/compiler.ts
var DOMAIN_TITLES = {
  ingestion: "Panduan Ingestion (INGESTION_GUIDE)",
  warehouse: "Panduan Warehouse & Transformasi (WAREHOUSE_GUIDE)",
  serving: "Panduan Serving Layer (SERVING_GUIDE)",
  consumption: "Panduan Consumption App & BI (CONSUMPTION_GUIDE)",
  orchestration: "Panduan Orchestration (ORCHESTRATION_GUIDE)",
  observability: "Panduan Observability & Monitoring (OBSERVABILITY_GUIDE)",
  git: "Panduan Git & CI/CD Data Engineering (GIT_GUIDE)",
  ops: "Panduan Infrastruktur & Operasional Data (OPS_GUIDE)"
};
var FENCE_RE2 = /^(`{3,}|~{3,})/;
var H2_RE = /^##\s+(?:\d+[.)]\s+)?(.+)$/;
function compareText2(a, b) {
  return a < b ? -1 : a > b ? 1 : 0;
}
function updateFenceState2(line, activeFence) {
  const trimmed = line.trimStart();
  const match = FENCE_RE2.exec(trimmed);
  if (!match) {
    return activeFence;
  }
  const marker = match[1];
  if (activeFence === null) {
    return marker;
  }
  if (trimmed.startsWith(activeFence[0].repeat(activeFence.length)) && trimmed.trim() === marker) {
    return null;
  }
  return activeFence;
}
function numberLevel2Headings(body, startNumber) {
  let current = startNumber;
  let activeFence = null;
  const lines = body.split("\n").map((line) => {
    activeFence = updateFenceState2(line, activeFence);
    if (activeFence !== null) {
      return line;
    }
    const match = H2_RE.exec(line);
    if (!match) {
      return line;
    }
    const heading2 = `## ${current}. ${match[1].trim()}`;
    current += 1;
    return heading2;
  });
  return { text: lines.join("\n").trim(), nextNumber: current };
}
function normalizeSpecDir2(specDir) {
  const raw = (specDir ?? "docs/spec").replace(/\\/g, "/").replace(/^\.\//, "").replace(/\/+$/, "");
  return raw.length > 0 ? raw : "docs/spec";
}
function compileGuides(input) {
  const { resolved, catalogVersion, presetId } = input;
  if (!resolved.ok) {
    const summary = resolved.errors.map((e) => e.message).join("; ");
    throw new Error(`Cannot compile guides with resolution errors: ${summary}`);
  }
  const activeSet = new Set(resolved.activeDomains);
  const orderedActiveDomains = DOMAINS.filter((d) => activeSet.has(d));
  const presetLabel = presetId ?? "custom";
  const specDir = normalizeSpecDir2(input.specDir);
  return orderedActiveDomains.map((domain) => {
    const entries = [];
    for (const mod of resolved.resolved) {
      for (const fragment of mod.fragments) {
        if (fragment.target === domain) {
          entries.push({ module: mod, fragment });
        }
      }
    }
    entries.sort((a, b) => {
      const orderCmp = a.module.frontmatter.order - b.module.frontmatter.order;
      if (orderCmp !== 0) return orderCmp;
      return compareText2(a.module.frontmatter.id, b.module.frontmatter.id);
    });
    const moduleIds = entries.map((e) => e.module.frontmatter.id);
    const filename = getGuideFilename(domain);
    const headerLines = [
      `<!-- AUTO-GENERATED by data-playbook v${catalogVersion} | DO NOT EDIT MANUALLY -->`,
      `<!-- Preset: ${presetLabel} | Modules: ${moduleIds.join(", ")} -->`,
      "",
      `# ${DOMAIN_TITLES[domain]}`,
      "",
      `> Dihasilkan otomatis oleh \`data-playbook\` v${catalogVersion} (preset: \`${presetLabel}\`). Dokumen ini berisi **aturan eksekusi teknis** yang wajib dipatuhi AI; jangan edit manual (jalankan \`update\` / \`reconfigure\`, dan catat pengecualian proyek di \`AGENTS.md\`).`,
      `> Modul aktif: ${moduleIds.map((id) => `\`${id}\``).join(", ")}`
    ];
    if (isSpecDomain(domain)) {
      const specFile = getSpecFilename(domain);
      headerLines.push(
        `> Pasangan spesifikasi proyek: \`${specDir}/${specFile}\` (beserta induk \`${specDir}/PROJECT_SPEC.md\`)`
      );
    }
    const relatedDomains = orderedActiveDomains.filter((other) => other !== domain);
    if (relatedDomains.length > 0) {
      const links = relatedDomains.map((other) => {
        const otherFile = getGuideFilename(other);
        return `[${otherFile}](./${otherFile})`;
      }).join(" | ");
      headerLines.push(`> Panduan terkait: ${links}`);
    }
    const sections = [];
    const checklistItems = [];
    const seenChecklist = /* @__PURE__ */ new Set();
    let sectionNumber = 1;
    for (const entry of entries) {
      const numbered = numberLevel2Headings(entry.fragment.body, sectionNumber);
      sectionNumber = numbered.nextNumber;
      sections.push(numbered.text);
      for (const item of entry.fragment.checklist) {
        if (!seenChecklist.has(item)) {
          seenChecklist.add(item);
          checklistItems.push(item);
        }
      }
    }
    if (checklistItems.length > 0) {
      const checklistBlock = [
        `## ${sectionNumber}. Checklist Validasi Sebelum Selesai (untuk AI)`,
        "",
        ...checklistItems.map((item) => `- [ ] ${item}`)
      ].join("\n");
      sections.push(checklistBlock);
    }
    const content = [headerLines.join("\n"), "---", ...sections].join("\n\n") + "\n";
    return {
      domain,
      filename,
      moduleIds,
      content
    };
  });
}

// cli/src/core/resolver.ts
var BRIDGE_CORE_ID = "bridges/conventions/_core";
var MAX_AUTO_INCLUDE_PASSES = 5;
function compareText3(a, b) {
  return a < b ? -1 : a > b ? 1 : 0;
}
function isDomainActive(mod, activeSet) {
  return mod.frontmatter.domain === "bridge" || activeSet.has(mod.frontmatter.domain);
}
function detectAutoIncludeCycle(catalog, startIds, activeSet) {
  const state = /* @__PURE__ */ new Map();
  const stack = [];
  function dfs(id) {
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
function collectSatisfiedTokens(modules) {
  const tokens = /* @__PURE__ */ new Set();
  for (const mod of modules) {
    tokens.add(mod.frontmatter.id);
    for (const cap of mod.frontmatter.provides) {
      tokens.add(cap);
    }
  }
  return tokens;
}
function findConflictsBetween(a, b) {
  if (a.frontmatter.id === b.frontmatter.id) {
    return null;
  }
  const bTokens = /* @__PURE__ */ new Set([b.frontmatter.id, ...b.frontmatter.provides]);
  for (const ref of a.frontmatter.conflicts) {
    if (bTokens.has(ref)) {
      return `"${a.frontmatter.id}" conflicts with "${b.frontmatter.id}" (rule: ${ref})`;
    }
  }
  const aTokens = /* @__PURE__ */ new Set([a.frontmatter.id, ...a.frontmatter.provides]);
  for (const ref of b.frontmatter.conflicts) {
    if (aTokens.has(ref)) {
      return `"${b.frontmatter.id}" conflicts with "${a.frontmatter.id}" (rule: ${ref})`;
    }
  }
  return null;
}
function resolveSelection(catalog, input) {
  const activeDomains = Array.from(new Set(input.activeDomains));
  const activeSet = new Set(activeDomains);
  const selected = Array.from(new Set(input.selectedModuleIds));
  const errors = [];
  const resolvedMap = /* @__PURE__ */ new Map();
  const autoIncludedSet = /* @__PURE__ */ new Set();
  for (const id of selected) {
    const mod = catalog.getModule(id);
    if (!mod) {
      errors.push({
        code: "unknown_module",
        moduleId: id,
        message: `Unknown module ID: "${id}"`
      });
      continue;
    }
    if (!isDomainActive(mod, activeSet)) {
      errors.push({
        code: "inactive_domain",
        moduleId: id,
        target: mod.frontmatter.domain,
        message: `Module "${id}" belongs to inactive domain "${mod.frontmatter.domain}"`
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
        message: `Missing required core module "${coreId}" for active domain "${domain}"`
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
      message: `Circular auto_include detected: ${cycle.join(" -> ")}`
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
              message: `Module "${mod.frontmatter.id}" auto_includes unknown module "${incId}"`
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
    (mod) => mod.frontmatter.domain === "bridge"
  );
  if (hasActiveBridge && !resolvedMap.has(BRIDGE_CORE_ID)) {
    const bridgeCore = catalog.getModule(BRIDGE_CORE_ID);
    if (!bridgeCore) {
      errors.push({
        code: "missing_core",
        moduleId: BRIDGE_CORE_ID,
        target: "bridge",
        message: `Missing required bridge core module "${BRIDGE_CORE_ID}"`
      });
    } else {
      resolvedMap.set(BRIDGE_CORE_ID, bridgeCore);
      autoIncludedSet.add(BRIDGE_CORE_ID);
    }
  }
  const resolved = Array.from(resolvedMap.values()).sort((a, b) => {
    const domainCmp = compareText3(a.frontmatter.domain, b.frontmatter.domain);
    if (domainCmp !== 0) return domainCmp;
    const orderCmp = a.frontmatter.order - b.frontmatter.order;
    if (orderCmp !== 0) return orderCmp;
    return compareText3(a.frontmatter.id, b.frontmatter.id);
  });
  const satisfied = collectSatisfiedTokens(resolved);
  for (const mod of resolved) {
    for (const req of mod.frontmatter.requires) {
      if (!satisfied.has(req)) {
        errors.push({
          code: "missing_requirement",
          moduleId: mod.frontmatter.id,
          target: req,
          message: `Module "${mod.frontmatter.id}" requires "${req}" which is not satisfied`
        });
      }
    }
  }
  const reportedPairs = /* @__PURE__ */ new Set();
  for (let i = 0; i < resolved.length; i++) {
    const a = resolved[i];
    for (let j = i + 1; j < resolved.length; j++) {
      const b = resolved[j];
      const conflictMsg = findConflictsBetween(a, b);
      if (conflictMsg) {
        const pairKey = [a.frontmatter.id, b.frontmatter.id].sort(compareText3).join("|");
        if (!reportedPairs.has(pairKey)) {
          reportedPairs.add(pairKey);
          errors.push({
            code: "conflict",
            moduleId: a.frontmatter.id,
            target: b.frontmatter.id,
            message: conflictMsg
          });
        }
      }
    }
  }
  return {
    ok: errors.length === 0,
    activeDomains,
    selected,
    autoIncluded: Array.from(autoIncludedSet).sort(compareText3),
    resolved,
    resolvedIds: resolved.map((m) => m.frontmatter.id),
    errors
  };
}
function filterCompatibleOptions(catalog, currentSelection, candidates, activeDomains) {
  const activeSet = new Set(activeDomains);
  const base = resolveSelection(catalog, {
    activeDomains,
    selectedModuleIds: currentSelection
  });
  const compatible = [];
  const incompatible = [];
  for (const candidate of candidates) {
    const reasons = [];
    if (!isDomainActive(candidate, activeSet)) {
      reasons.push(`Domain "${candidate.frontmatter.domain}" is not active`);
    }
    const candidateBundle = [candidate];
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

// cli/src/ui/wizard.ts
import * as clack from "@clack/prompts";
var WIZARD_DOMAIN_ORDER = DOMAIN_SECTION_ORDER;
var clackPromptAdapter = {
  intro: (title) => clack.intro(title),
  outro: (message) => clack.outro(message),
  note: (message, title) => clack.note(message, title),
  cancel: (message) => clack.cancel(message),
  isCancel: (value) => clack.isCancel(value),
  select: (opts) => clack.select({
    message: opts.message,
    options: opts.options,
    initialValue: opts.initialValue
  }),
  multiselect: (opts) => clack.multiselect({
    message: opts.message,
    options: opts.options,
    initialValues: opts.initialValues,
    required: opts.required
  }),
  text: (opts) => clack.text(opts)
};
function shouldAskBridges(activeDomains) {
  const activeSet = new Set(activeDomains);
  return SPEC_DOMAINS.some((d) => activeSet.has(d));
}
async function runWizard(catalog, options = {}) {
  const prompts = options.prompts ?? clackPromptAdapter;
  const mode = options.mode ?? "init";
  const initial = options.initialSelection;
  const defaultOutDir = initial?.outDir ?? options.defaultOutDir ?? "docs/guide";
  const defaultSpecDir = initial?.specDir ?? options.defaultSpecDir ?? "docs/spec";
  prompts.intro(
    mode === "reconfigure" ? "data-playbook reconfigure" : `data-playbook init (v${catalog.version})`
  );
  if (mode === "init" && catalog.presets.length > 0) {
    const modeOptions = [
      ...catalog.presets.map((p) => ({
        value: `preset:${p.config.id}`,
        label: `Preset: ${p.config.title}`,
        hint: `${p.config.id} (${p.config.domains.join(", ")})`
      })),
      {
        value: "custom",
        label: "Custom (pilih domain dan modul secara manual)",
        hint: "wizard interaktif"
      }
    ];
    const pickedMode = await prompts.select({
      message: "Pilih preset siap pakai atau konfigurasi custom:",
      options: modeOptions,
      initialValue: initial?.preset ? `preset:${initial.preset}` : void 0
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
        initialValue: defaultOutDir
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
        specDir: defaultSpecDir
      };
    }
  }
  const initialDomains = initial?.domains && initial.domains.length > 0 ? [...initial.domains] : [...DOMAINS];
  const pickedDomains = await prompts.multiselect({
    message: "Pilih domain panduan yang aktif untuk proyek ini:",
    options: DOMAINS.map((domain) => ({
      value: domain,
      label: DOMAIN_META[domain].label,
      hint: DOMAIN_META[domain].hint
    })),
    initialValues: initialDomains,
    required: true
  });
  if (prompts.isCancel(pickedDomains)) {
    prompts.cancel("Dibatalkan oleh pengguna.");
    return null;
  }
  const activeSet = new Set(pickedDomains);
  const activeDomains = DOMAINS.filter((d) => activeSet.has(d));
  const initialSelectedSet = new Set(initial?.selected ?? []);
  const selected = [];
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
      catalog.getGroupsForDomain(domain).filter((g) => g !== "_core")
    );
    for (const group of groups) {
      const groupModules = domainModules.filter((m) => m.frontmatter.group === group);
      const { compatible } = filterCompatibleOptions(
        catalog,
        selected,
        groupModules,
        activeDomains
      );
      if (compatible.length === 0) {
        continue;
      }
      const isMulti = isMultiSelectGroup(domain, group);
      const promptOptions = compatible.map((mod) => ({
        value: mod.frontmatter.id,
        label: mod.frontmatter.title,
        hint: mod.frontmatter.description
      }));
      if (isMulti) {
        const preselected = compatible.map((m) => m.frontmatter.id).filter((id) => initialSelectedSet.has(id));
        const picked = await prompts.multiselect({
          message: `[${domain}] Pilih opsi ${group} (opsional, multi-select):`,
          options: promptOptions,
          initialValues: preselected,
          required: false
        });
        if (prompts.isCancel(picked)) {
          prompts.cancel("Dibatalkan oleh pengguna.");
          return null;
        }
        selected.push(...picked);
      } else {
        const preselected = compatible.find(
          (m) => initialSelectedSet.has(m.frontmatter.id)
        )?.frontmatter.id;
        const picked = await prompts.select({
          message: `[${domain}] Pilih ${group}:`,
          options: promptOptions,
          initialValue: preselected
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
      initialValue: defaultOutDir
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
    specDir: defaultSpecDir
  };
}

// cli/src/commands/init.ts
function parseCsv(value) {
  if (!value) {
    return [];
  }
  return value.split(",").map((item) => item.trim()).filter((item) => item.length > 0);
}
function parseDomainsCsv(value) {
  const rawItems = parseCsv(value);
  if (rawItems.length === 0) {
    return { error: "At least one domain must be provided." };
  }
  const domains = [];
  for (const item of rawItems) {
    const parsed = DomainSchema.safeParse(item);
    if (!parsed.success) {
      return {
        error: `Invalid domain "${item}". Valid domains: ${DOMAINS.join(", ")}`
      };
    }
    if (!domains.includes(parsed.data)) {
      domains.push(parsed.data);
    }
  }
  return { domains };
}
async function runInit(options = {}) {
  const io = options.io ?? defaultIO;
  const projectRoot = options.projectRoot ?? process.cwd();
  const catalogDir = options.catalogDir ?? process.env.DATA_PLAYBOOK_CATALOG ?? resolvePackageRoot();
  const catalog = loadCatalog(catalogDir);
  const nonInteractive = Boolean(
    options.config || options.yes || options.preset || options.domains || options.modules
  );
  let activeDomains;
  let selectedModules;
  let presetId = null;
  let outDir = normalizeOutDir(options.out ?? "docs/guide");
  let specDir = normalizeSpecDir(options.specDir ?? "docs/spec");
  if (options.config) {
    const configPath = resolve6(projectRoot, options.config);
    if (!existsSync6(configPath)) {
      io.stderr(error(`File konfigurasi form tidak ditemukan: ${configPath}`));
      return 1;
    }
    let parsedForm;
    try {
      const rawContent = readFileSync6(configPath, "utf8");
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
            `Unknown preset "${parsedForm.preset}" in ${options.config}. Available presets: ${available}`
          )
        );
        return 1;
      }
      presetId = preset.config.id;
      activeDomains = parsedForm.domains.length > 0 ? [...parsedForm.domains] : [...preset.config.domains];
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
          const sameDomains = preset.config.domains.length === activeDomains.length && preset.config.domains.every((d) => activeDomains.includes(d));
          const sameMods = preset.config.modules.length === selectedModules.length && preset.config.modules.every((m) => selectedModules.includes(m));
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
      selectedModules = Array.from(/* @__PURE__ */ new Set([...selectedModules, ...parseCsv(options.modules)]));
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
        selectedModules = Array.from(/* @__PURE__ */ new Set([...selectedModules, ...parseCsv(options.modules)]));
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
          "Non-interactive init requires --config <file>, --preset <id>, or --domains <csv> (with optional --modules <csv>)."
        )
      );
      return 1;
    }
  } else {
    const wizardResult = await runWizard(catalog, {
      mode: "init",
      defaultOutDir: outDir,
      defaultSpecDir: specDir,
      prompts: options.prompts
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
    selectedModuleIds: selectedModules
  });
  if (!resolved.ok) {
    io.stderr(
      [error("Failed to resolve module selection:"), formatResolutionErrors(resolved.errors)].join(
        "\n"
      )
    );
    return 1;
  }
  const compiled = compileGuides({
    resolved,
    catalogVersion: catalog.version,
    presetId,
    specDir
  });
  if (options.dryRun) {
    const coreIds = resolved.resolvedIds.filter((id) => id.endsWith("/_core"));
    const coreSet = new Set(coreIds);
    const autoOnlyIds = resolved.autoIncluded.filter((id) => !coreSet.has(id));
    const autoSet = new Set(autoOnlyIds);
    const previewLines = [
      heading("data-playbook init --dry-run (pratinjau)"),
      success(
        `Kombinasi valid: ${resolved.activeDomains.length} domain aktif, ${resolved.resolvedIds.length} modul total (${resolved.selected.length} dipilih, ${coreIds.length} core, ${autoOnlyIds.length} auto-include)`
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
      info("Dry run selesai: tidak ada file yang ditulis.")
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
    resolved: resolved.resolvedIds
  });
  const agentsResult = writeAgentsMd(projectRoot, {
    outDir,
    specDir,
    domains: resolved.activeDomains,
    catalogVersion: catalog.version,
    force: Boolean(options.forceAgents)
  });
  const lines = [
    heading("data-playbook init complete"),
    success(
      `Generated ${compiled.length} guide(s) in ${outDir}/ (${writeResult.written.length} written, ${writeResult.unchanged.length} unchanged)`
    ),
    success(`Manifest written: ${manifestPath}`)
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

// cli/src/commands/kickoff.ts
import { existsSync as existsSync7, mkdirSync as mkdirSync4, writeFileSync as writeFileSync4 } from "fs";
import { dirname as dirname3, join as join5, resolve as resolve7 } from "path";

// cli/src/core/spec-checklist.ts
function formatOptionLine(mod) {
  const tags = [];
  if (mod.frontmatter.requires.length > 0) {
    tags.push(`Syarat: ${mod.frontmatter.requires.map(formatRequirementLabel).join(", ")}`);
  }
  if (mod.frontmatter.auto_include.length > 0) {
    tags.push(`Otomatis tambah: ${mod.frontmatter.auto_include.map((id) => `\`${id}\``).join(", ")}`);
  }
  const suffix = tags.length > 0 ? ` *(${tags.join(" | ")})*` : "";
  return `  - \`${mod.frontmatter.id}\` (**${mod.frontmatter.title}**): ${mod.frontmatter.description}${suffix}`;
}
function renderCatalogGroupsForDomain(catalog, domain) {
  const groups = sortGroupNames(
    domain,
    catalog.getGroupsForDomain(domain).filter((g) => g !== "_core")
  );
  const lines = [];
  for (const group of groups) {
    const meta = getGroupMeta(domain, group);
    const mods = catalog.getModulesByDomain(domain).filter((m) => m.frontmatter.group === group);
    if (mods.length === 0) continue;
    const modeLabel = meta.multiple ? "Pilih 0 atau lebih" : "Pilih 1";
    lines.push(`- [ ] **${meta.title}** *(${modeLabel})*: ${meta.description}`);
    for (const mod of mods) {
      lines.push(formatOptionLine(mod));
    }
  }
  return lines;
}
function generateSpecChecklist(catalog) {
  const nonCoreCount = catalog.modules.filter((m) => m.frontmatter.group !== "_core").length;
  const lines = [
    `<!-- data-playbook-spec-checklist | catalog v${catalog.version} -->`,
    `<!-- Dihasilkan otomatis dari katalog data-playbook (${catalog.modules.length} modul, ${nonCoreCount} opsi pilihan, ${catalog.presets.length} preset). -->`,
    "",
    "# Checklist Diskusi Spesifikasi Proyek Data Engineering (`data-playbook`)",
    "",
    "Dokumen ini adalah **panduan wawancara dan ceklist diskusi awal (Tahap 1)** untuk AI coding agent dan pemilik proyek sebelum mengompilasi panduan teknis (`*_GUIDE.md`) dari `data-playbook`.",
    "",
    "---",
    "",
    "## Batas Tegas: Dokumen SPEC vs Dokumen `*_GUIDE.md` (WAJIB DIPATUHI AI)",
    "",
    "| Tulis di `docs/spec/*.md` (**SPEC = APA & KENAPA**) | JANGAN Tulis di SPEC (Sudah Ada di `docs/guide/*_GUIDE.md`) |",
    "|---|---|",
    "| Tujuan bisnis, ruang lingkup MVP, rumus pasti KPI (`net_revenue`, dll.) | Aturan coding generik (anti `SELECT *`, anti `FLOAT`, CTE hygiene) |",
    "| Daftar keputusan arsitektur & stack terpilih + **alasan bisnis/teknisnya** | Penjabaran ulang standar idempotency, retry, anti-OOM, atau Docker hygiene |",
    "| Inventaris sumber konkret, daftar endpoint & jadwal spesifik tiap grup | Aturan cara menulis atomic swap, token lock, atau `catchup=False` |",
    "| Daftar tabel Bronze/Silver/Gold/Serving, *grain*, definisi kolom, & field PII nyata | Checklist pengujian, Conventional Commits, atau aturan CI/CD umum |",
    "| Daftar dashboard BI, endpoint Data API (OpenAPI), role/tenant, & SLA jam tayang | Standar isolasi jaringan, secret management, & backup generik |",
    "",
    "## Instruksi untuk AI Coding Agent",
    "",
    "1. **Diskusi bertahap, bukan membanjiri pertanyaan:** bahas satu domain atau satu kelompok keputusan per giliran. Tawarkan opsi konkret beserta trade-off singkatnya.",
    "2. **Tandai status setiap keputusan** di dokumen SPEC:",
    "   - **`[Putusan]`**: sudah disepakati dan dikunci.",
    "   - **`[Usulan]`**: arah default sementara yang masih bisa diubah.",
    "   - **`[Terbuka]`**: butuh data tambahan atau keputusan lanjutan sebelum eksekusi.",
    "3. **Pola pasangan output Tahap 1 (`docs/spec/`):**",
    "   - Induk lintas-domain: `docs/spec/PROJECT_SPEC.md`",
    ...SPEC_DOMAINS.map(
      (d) => `   - \`${d}\`: \`docs/spec/${getSpecFilename(d)}\` <-> \`docs/guide/${getGuideFilename(d)}\``
    ),
    "   - **`git` dan `ops` TIDAK memiliki file `GIT_SPEC.md` atau `OPS_SPEC.md`:** cukup pilih opsinya pada Bagian 8 & 9 lalu centang di `PLAYBOOK_FORM.md`.",
    "4. **Hormati kompatibilitas antar-opsi:** perhatikan keterangan *(Syarat: ...)* dan *(Otomatis tambah: ...)* agar kombinasi stack valid.",
    "5. **Jembatan ke Tahap 2 (Kompilasi Aturan `data-playbook`):** setelah seluruh keputusan kritis berstatus `[Putusan]`, petakan ID modul terpilih ke `PLAYBOOK_FORM.md`, pratinjau dengan `--dry-run`, lalu kompilasi `docs/guide/*_GUIDE.md`.",
    "",
    "---",
    "",
    "## 0. Konteks Proyek, Ruang Lingkup & Preset Awal (`docs/spec/PROJECT_SPEC.md`)",
    "",
    "### A. Spesifikasi Bisnis & Ruang Lingkup Proyek",
    "- [ ] **Tujuan & Masalah Data:** keputusan bisnis atau fitur aplikasi apa yang didukung pipeline ini, dan siapa stakeholder utamanya?",
    "- [ ] **Ruang Lingkup MVP vs Fase Lanjut:** sumber, mart, dan dashboard/API mana yang wajib masuk rilis pertama, dan mana yang eksplisit ditunda?",
    "- [ ] **Daftar KPI & Rumus Bisnis Eksplisit:** tuliskan definisi matematis metrik kunci (perlakuan refund, cancel, diskon, pajak, mata uang, zona waktu bisnis).",
    "- [ ] **Garis Merah Bisnis (Red Lines):** batas toleransi selisih rekonsiliasi keuangan, isolasi multi-tenant, dan kepatuhan privasi/UU PDP.",
    "- [ ] **Domain Panduan Aktif:** tentukan domain yang dipakai proyek ini (mendukung proyek parsial 1-8 domain):",
    ...DOMAINS.map((d) => {
      const meta = DOMAIN_META[d];
      const specNote = meta.specFile ? `pasangan \`docs/spec/${meta.specFile}\`` : "tanpa file SPEC";
      return `  - \`${d}\` (**${meta.label}** -> \`${meta.guideFile}\`, ${specNote}): ${meta.description}`;
    }),
    "",
    "### B. Cek Cepat Preset Siap Pakai (Opsional)",
    "Jika profil proyek cocok dengan salah satu preset berikut, gunakan sebagai titik awal diskusi lalu sesuaikan seperlunya:",
    "",
    "| Preset ID | Domain Aktif | Ringkasan Stack |",
    "|---|---|---|",
    ...catalog.presets.map(
      (p) => `| \`${p.config.id}\` | ${p.config.domains.join(", ")} | ${p.config.description} |`
    ),
    "",
    "---",
    "",
    "## 1. Domain `INGESTION` (`docs/spec/INGESTION_SPEC.md`)",
    "",
    "*Lewati bagian ini jika domain `ingestion` tidak aktif.*",
    "",
    "### A. Spesifikasi Proyek Konkret (Tulis ke `INGESTION_SPEC.md`)",
    "- [ ] **Inventaris Sumber & Kelompok Endpoint:** daftar setiap sumber (DB/API/File/Stream/SaaS), kelompok endpoint/tabelnya, jadwal tarik per kelompok (cadence), kolom watermark/window, dan estimasi volume harian.",
    "- [ ] **Karakteristik Auth, Rate-Limit & Quirks Sumber:** metode autentikasi (OAuth/API key/read-replica), masa berlaku token, batas rate-limit, kebutuhan parent-child detail fetch, serta anomali data sumber.",
    "- [ ] **Pemetaan Target Pendaratan:** tabel/schema `raw` atau lokasi bucket/prefix landing untuk masing-masing sumber serta perlakuan data rusak per sumber.",
    "- [ ] **Batasan Operasional Sumber:** jam maintenance sumber, ketersediaan read-replica, dan jeda finalisasi data (mis. settlement H+N hari).",
    "",
    "### B. Keputusan Arsitektur & Stack `data-playbook` (Catat Pilihan + Alasan di SPEC)",
    ...renderCatalogGroupsForDomain(catalog, "ingestion"),
    "",
    "---",
    "",
    "## 2. Domain `WAREHOUSE & TRANSFORM` (`docs/spec/WAREHOUSE_SPEC.md`)",
    "",
    "*Lewati bagian ini jika domain `warehouse` tidak aktif.*",
    "",
    "### A. Spesifikasi Proyek Konkret (Tulis ke `WAREHOUSE_SPEC.md`)",
    "- [ ] **Inventaris Model & Tabel per Layer:** daftar tabel per layer (Bronze/Silver/Gold atau Staging/Int/Mart), *grain* tiap tabel (1 baris = apa), primary/surrogate key, dan kolom partisi/cluster.",
    "- [ ] **Logika Bisnis & Rumus Transformasi:** aturan filter status transaksi, refund/void, mata uang, konversi zona waktu bisnis, serta dimensi apa saja yang butuh riwayat SCD Type 2.",
    "- [ ] **Seed & Referensi Bisnis:** daftar tabel lookup/mapping kategori, status, channel, atau kalender fiskal.",
    "- [ ] **Aturan Multi-Tenant & Edge Case (jika relevan):** kolom `tenant_id`, penanganan late-arriving data, dan deduplikasi sumber.",
    "",
    "### B. Keputusan Arsitektur & Stack `data-playbook` (Catat Pilihan + Alasan di SPEC)",
    ...renderCatalogGroupsForDomain(catalog, "warehouse"),
    "",
    "---",
    "",
    "## 3. Domain `SERVING LAYER` (`docs/spec/SERVING_SPEC.md`)",
    "",
    "*Lewati bagian ini jika domain `serving` tidak aktif.*",
    "",
    "### A. Spesifikasi Proyek Konkret (Tulis ke `SERVING_SPEC.md`)",
    "- [ ] **Inventaris Tabel Serving & Consistency Group:** daftar tabel/view yang di-push dari DWH ke Serving Store, pengelompokan tabel yang harus sinkron bersama, strategi sync per tabel, serta jadwal push tiap grup.",
    "- [ ] **Pola Query Konsumen & Kebutuhan Index:** filter, sort, dan agregasi yang paling sering dijalankan App/BI serta target latency query.",
    "- [ ] **Retensi Hot-Window per Tabel:** tabel mana yang menyimpan histori penuh dan tabel mana yang dibatasi rolling window (mis. 90 hari / 12 bulan).",
    "- [ ] **Metrik Rekonsiliasi DWH <-> Serving:** kolom agregat kunci (mis. jumlah baris & sum nominal) beserta toleransi selisihnya per tabel.",
    "",
    "### B. Keputusan Arsitektur & Stack `data-playbook` (Catat Pilihan + Alasan di SPEC)",
    ...renderCatalogGroupsForDomain(catalog, "serving"),
    "",
    "---",
    "",
    "## 4. Domain `CONSUMPTION (APP & BI)` (`docs/spec/CONSUMPTION_SPEC.md`)",
    "",
    "*Lewati bagian ini jika domain `consumption` tidak aktif.*",
    "",
    "### A. Spesifikasi Proyek Konkret (Tulis ke `CONSUMPTION_SPEC.md`)",
    "- [ ] **Inventaris Konsumen & Role Akses:** daftar BI Tools, aplikasi web/mobile, atau tim analyst yang membaca Serving beserta batas schema/view/endpoint dan quota/timeout masing-masing.",
    "- [ ] **Daftar Dashboard BI & Jadwal Refresh:** nama dashboard, audiens bisnis, metrik utama, mode query (DirectQuery vs Extract), dan penyelarasan jam refresh dengan push Serving.",
    "- [ ] **Daftar Endpoint Data API / View Kontrak:** path/nama view, parameter filter, jenis pagination, SLA latency, dan kebutuhan isolasi `tenant_id`.",
    "",
    "### B. Keputusan Arsitektur & Stack `data-playbook` (Catat Pilihan + Alasan di SPEC)",
    ...renderCatalogGroupsForDomain(catalog, "consumption"),
    "",
    "---",
    "",
    "## 5. Domain `ORCHESTRATION` (`docs/spec/ORCHESTRATION_SPEC.md`)",
    "",
    "*Lewati bagian ini jika domain `orchestration` tidak aktif.*",
    "",
    "### A. Spesifikasi Proyek Konkret (Tulis ke `ORCHESTRATION_SPEC.md`)",
    "- [ ] **Inventaris DAG / Asset Group & Jadwal:** daftar pipeline konkret, jadwal cron/event trigger, upstream dependency, dan alokasi concurrency pool per sumber.",
    "- [ ] **Skenario Backfill Proyek:** rentang tanggal backfill yang paling sering dibutuhkan, batas paralelisme aman, dan estimasi dampaknya ke sumber/DWH.",
    "- [ ] *(Catatan: matriks SLA, ambang anomali, dan kanal alerting didefinisikan satu pintu di `OBSERVABILITY_SPEC.md`.)*",
    "",
    "### B. Keputusan Arsitektur & Stack `data-playbook` (Catat Pilihan + Alasan di SPEC)",
    ...renderCatalogGroupsForDomain(catalog, "orchestration"),
    "",
    "---",
    "",
    "## 6. Domain `OBSERVABILITY & MONITORING` (`docs/spec/OBSERVABILITY_SPEC.md`)",
    "",
    "*Lewati bagian ini jika domain `observability` tidak aktif.*",
    "",
    "### A. Spesifikasi Proyek Konkret (Tulis ke `OBSERVABILITY_SPEC.md`)",
    "- [ ] **Matriks Tier Kekritisan & Target SLA:** pipeline/mart/endpoint mana yang masuk Tier-1 Critical vs Tier-2 Warning beserta target jam tayang atau latency maksimumnya.",
    "- [ ] **Ambang Batas Anomali (Thresholds):** batas penurunan volume baris per tabel, batas null rate, toleransi selisih rekonsiliasi, lag CDC/WAL, p95 latency Serving, dan batas biaya/disk.",
    "- [ ] **Lokasi & Retensi Tabel Audit Ledger:** tempat penyimpanan dan masa retensi `pipeline_runs`, `dq_results`, serta `serving_sync_status` (jika aktif).",
    "- [ ] **Inventaris Kanal Alerting, Eskalasi & Runbook:** kanal Critical vs Warning, PIC tiap domain, serta langkah tindak lanjut singkat untuk insiden paling umum.",
    "",
    "### B. Keputusan Arsitektur & Stack `data-playbook` (Catat Pilihan + Alasan di SPEC)",
    ...renderCatalogGroupsForDomain(catalog, "observability"),
    "",
    "---",
    "",
    "## 7. Keputusan Lintas-Domain (`BRIDGES` -> Catat di `docs/spec/PROJECT_SPEC.md`)",
    "",
    "*Aktifkan saat proyek memakai minimal 2 domain data inti. Setiap pilihan otomatis menyinkronkan aturan di seluruh guide terdampak. (Catatan: `bridges/quality` fokus pada runtime data quality di produksi; pre-deploy testing diatur per domain masing-masing.)*",
    "",
    "### A. Detail Spesifikasi Lintas-Domain (Tulis ke `PROJECT_SPEC.md`)",
    "- [ ] **Daftar Field PII Nyata:** tabel/sumber dan kolom sensitif apa saja yang ada di proyek ini, serta perlakuan spesifiknya (drop / salted hash / mask).",
    "- [ ] **Batas Kontrak & Data Owner:** siapa pemilik tiap domain/mart dan mekanisme koordinasi perubahan skema dengan tim konsumen.",
    "",
    "### B. Opsi Bridges `data-playbook`",
    ...renderCatalogGroupsForDomain(catalog, "bridge"),
    "",
    "---",
    "",
    "## 8. Pilihan Konfigurasi `GIT & CI/CD` *(Tanpa File `GIT_SPEC.md`)*",
    "",
    "*Domain `git` murni berisi aturan kerja (`GIT_GUIDE.md`). Cukup pilih konfigurasi di bawah untuk dipetakan ke `PLAYBOOK_FORM.md`.*",
    "",
    ...renderCatalogGroupsForDomain(catalog, "git"),
    "",
    "---",
    "",
    "## 9. Pilihan Konfigurasi `INFRA & OPS` *(Tanpa File `OPS_SPEC.md`)*",
    "",
    "*Domain `ops` murni berisi aturan operasional (`OPS_GUIDE.md`). Cukup pilih konfigurasi di bawah untuk dipetakan ke `PLAYBOOK_FORM.md`.*",
    "",
    ...renderCatalogGroupsForDomain(catalog, "ops"),
    "",
    "---",
    "",
    "## 10. Jembatan ke Tahap 2 (Kompilasi Aturan `data-playbook`)",
    "",
    "Setelah seluruh keputusan kritis di `docs/spec/*.md` berstatus **`[Putusan]`**:",
    "",
    "1. Centang `- [x]` seluruh domain aktif dan ID modul terpilih pada `PLAYBOOK_FORM.md` (atau pilih secara visual melalui Web Form `data-playbook`).",
    "2. Verifikasi kompatibilitas dan pratinjau file tanpa menulis perubahan apa pun:",
    "   ```bash",
    "   pnpm dlx github:Ardiyanto24/data-playbook init --config PLAYBOOK_FORM.md --dry-run",
    "   ```",
    "3. Jika hasil pratinjau valid, kompilasi seluruh panduan teknis proyek (`docs/guide/*_GUIDE.md`, `.guides.json`, dan `AGENTS.md` berpasangan):",
    "   ```bash",
    "   pnpm dlx github:Ardiyanto24/data-playbook init --config PLAYBOOK_FORM.md",
    "   ```",
    "4. Pastikan AI coding agent membaca pasangan `docs/spec/*_SPEC.md` + `docs/guide/*_GUIDE.md` melalui tabel routing di `AGENTS.md` sebelum menulis kode.",
    ""
  ];
  return lines.join("\n");
}

// cli/src/commands/kickoff.ts
function parseKickoffDomains(raw) {
  if (!raw || raw.trim().length === 0) {
    return {};
  }
  const items = raw.split(",").map((s) => s.trim()).filter(Boolean);
  const parsedDomains = [];
  for (const item of items) {
    const res = DomainSchema.safeParse(item);
    if (!res.success) {
      return {
        error: `Invalid domain "${item}". Valid domains: ${DOMAINS.join(", ")}`
      };
    }
    if (!parsedDomains.includes(res.data)) {
      parsedDomains.push(res.data);
    }
  }
  return { domains: parsedDomains };
}
function runKickoff(options = {}) {
  const io = options.io ?? defaultIO;
  const projectRoot = options.projectRoot ?? process.cwd();
  const catalogDir = options.catalogDir ?? process.env.DATA_PLAYBOOK_CATALOG ?? resolvePackageRoot();
  const catalog = loadCatalog(catalogDir);
  const targetDir = options.outDir?.trim() ? resolve7(projectRoot, options.outDir.trim()) : projectRoot;
  const domainParse = parseKickoffDomains(options.domains);
  if (domainParse.error) {
    io.stderr(error(domainParse.error));
    return 1;
  }
  let activeDomains = domainParse.domains;
  if (!activeDomains && options.preset) {
    const preset = catalog.getPreset(options.preset);
    if (preset) {
      activeDomains = [...preset.config.domains];
    }
  }
  const checklistPath = join5(targetDir, "SPEC_CHECKLIST.md");
  const formPath = join5(targetDir, "PLAYBOOK_FORM.md");
  const includeForm = !options.checklistOnly;
  const includeSpecTemplates = !options.checklistOnly && !options.noSpecTemplates;
  const specDir = normalizeSpecDir(options.specDir);
  const existing = [];
  if (existsSync7(checklistPath)) existing.push(checklistPath);
  if (includeForm && existsSync7(formPath)) existing.push(formPath);
  if (existing.length > 0 && !options.force) {
    io.stderr(
      error(
        `File kickoff sudah ada: ${existing.join(", ")}. Gunakan --force untuk menimpa atau pilih folder lain lewat --out-dir.`
      )
    );
    return 1;
  }
  let checklistContent;
  let formContent = null;
  try {
    checklistContent = generateSpecChecklist(catalog);
    if (includeForm) {
      formContent = generateMarkdownForm(catalog, {
        presetId: options.preset ?? null,
        outDir: options.guideOut,
        specDir
      });
    }
  } catch (err) {
    io.stderr(error(err instanceof Error ? err.message : String(err)));
    return 1;
  }
  mkdirSync4(dirname3(checklistPath), { recursive: true });
  writeFileSync4(checklistPath, checklistContent, "utf8");
  const lines = [
    heading("data-playbook kickoff ready"),
    success(`Created ${checklistPath} (catalog v${catalog.version})`)
  ];
  if (includeForm && formContent !== null) {
    writeFileSync4(formPath, formContent, "utf8");
    lines.push(success(`Created ${formPath}`));
  }
  if (includeSpecTemplates) {
    const specResult = writeSpecTemplates({
      projectRoot: targetDir,
      specDir,
      outDir: options.guideOut,
      domains: activeDomains,
      force: Boolean(options.force)
    });
    if (specResult.created.length > 0) {
      lines.push(
        success(
          `Created ${specResult.created.length} SPEC template(s) in ${specDir}/ (tanpa GIT_SPEC/OPS_SPEC)`
        )
      );
    }
    if (specResult.skipped.length > 0) {
      lines.push(
        info(`Preserved ${specResult.skipped.length} existing SPEC file(s) in ${specDir}/`)
      );
    }
  }
  if (options.force && existing.length > 0) {
    lines.push(warn(`Overwrote ${existing.length} existing file(s) (--force)`));
  }
  const formArg = options.outDir?.trim() ? `${options.outDir.trim().replace(/\\/g, "/").replace(/\/+$/, "")}/PLAYBOOK_FORM.md` : "PLAYBOOK_FORM.md";
  lines.push(
    "",
    info(
      `Tahap 1: Minta AI membaca SPEC_CHECKLIST.md untuk memandu diskusi & mengisi ${specDir}/PROJECT_SPEC.md beserta pasangan *_SPEC.md.`
    ),
    info(`Tahap 2: Setelah seluruh keputusan berstatus [Putusan], centang opsi di ${formArg} lalu jalankan:`),
    `  pnpm dlx github:Ardiyanto24/data-playbook init --config ${formArg} --dry-run`,
    `  pnpm dlx github:Ardiyanto24/data-playbook init --config ${formArg}`
  );
  io.stdout(lines.join("\n"));
  return 0;
}

// cli/src/commands/list.ts
function runList(options = {}) {
  const io = options.io ?? defaultIO;
  let filterDomain;
  if (options.domain !== void 0) {
    const parsed = ModuleDomainSchema.safeParse(options.domain);
    if (!parsed.success) {
      io.stderr(
        error(
          `Invalid domain "${options.domain}". Valid values: ${MODULE_DOMAINS.join(", ")}`
        )
      );
      return 1;
    }
    filterDomain = parsed.data;
  }
  const catalog = loadCatalog(
    options.catalogDir ?? process.env.DATA_PLAYBOOK_CATALOG ?? resolvePackageRoot()
  );
  const modules = filterDomain ? catalog.getModulesByDomain(filterDomain) : catalog.modules;
  if (options.json) {
    const payload = {
      catalogVersion: catalog.version,
      presets: catalog.presets.map((p) => p.config),
      modules: modules.map((m) => ({
        ...m.frontmatter,
        targets: m.fragments.map((f) => f.target)
      }))
    };
    io.stdout(JSON.stringify(payload, null, 2));
    return 0;
  }
  const lines = [];
  if (!filterDomain) {
    lines.push(heading(`Presets (${catalog.presets.length})`));
    if (catalog.presets.length === 0) {
      lines.push(`  ${dim("(none)")}`);
    } else {
      for (const preset of catalog.presets) {
        const domainList = preset.config.domains.join(", ");
        lines.push(`  \u2022 ${subheading(preset.config.id)} - ${preset.config.title}`);
        lines.push(`    ${dim(preset.config.description)} [${domainList}]`);
      }
    }
    lines.push("");
  }
  const targetDomains = filterDomain ? [filterDomain] : MODULE_DOMAINS;
  lines.push(heading(`Modules (${modules.length})`));
  for (const domain of targetDomains) {
    const domainModules = catalog.getModulesByDomain(domain);
    if (domainModules.length === 0) {
      continue;
    }
    lines.push(`
${subheading(domain.toUpperCase())}`);
    for (const group of catalog.getGroupsForDomain(domain)) {
      const groupModules = domainModules.filter((m) => m.frontmatter.group === group);
      lines.push(`  [${group}]`);
      for (const mod of groupModules) {
        lines.push(`    \u2022 ${mod.frontmatter.id} ${dim(`(${mod.frontmatter.title})`)}`);
      }
    }
  }
  io.stdout(lines.join("\n"));
  return 0;
}

// cli/src/commands/reconfigure.ts
async function runReconfigure(options = {}) {
  const io = options.io ?? defaultIO;
  const projectRoot = options.projectRoot ?? process.cwd();
  const catalogDir = options.catalogDir ?? process.env.DATA_PLAYBOOK_CATALOG ?? resolvePackageRoot();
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
        `No ${MANIFEST_FILENAME} found in ${projectRoot}. Run "data-playbook init" first to initialize this project.`
      )
    );
    return 1;
  }
  const catalog = loadCatalog(catalogDir);
  const nonInteractive = Boolean(
    options.yes || options.add || options.remove || options.domains || options.out
  );
  let nextDomains = [...manifest.domains];
  let nextSelected = [...manifest.selected];
  let nextOutDir = manifest.outDir;
  let nextPreset = manifest.preset;
  if (nonInteractive) {
    if (options.domains) {
      const parsed = parseDomainsCsv(options.domains);
      if (parsed.error || !parsed.domains) {
        io.stderr(error(parsed.error ?? "Invalid domains"));
        return 1;
      }
      nextDomains = parsed.domains;
      const activeSet = new Set(nextDomains);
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
      nextSelected = Array.from(/* @__PURE__ */ new Set([...nextSelected, ...toAdd]));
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
        specDir: manifest.specDir
      },
      prompts: options.prompts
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
    selectedModuleIds: nextSelected
  });
  if (!resolved.ok) {
    io.stderr(
      [
        error("Failed to resolve updated configuration:"),
        formatResolutionErrors(resolved.errors)
      ].join("\n")
    );
    return 1;
  }
  const compiled = compileGuides({
    resolved,
    catalogVersion: catalog.version,
    presetId: nextPreset,
    specDir: manifest.specDir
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
    resolved: resolved.resolvedIds
  });
  const prevDomainKey = DOMAINS.filter((d) => manifest.domains.includes(d)).join(",");
  const nextDomainKey = DOMAINS.filter((d) => resolved.activeDomains.includes(d)).join(",");
  const domainsChanged = prevDomainKey !== nextDomainKey;
  const outDirChanged = normalizeOutDir(manifest.outDir) !== nextOutDir;
  const lines = [
    heading("data-playbook reconfigure complete"),
    success(
      `Compiled ${compiled.length} guide(s) in ${nextOutDir}/ (${writeResult.written.length} updated, ${writeResult.unchanged.length} unchanged)`
    ),
    success(`Manifest updated: ${manifestPath}`),
    info(`AGENTS.md and ${manifest.specDir}/ were not modified.`)
  ];
  if (domainsChanged || outDirChanged) {
    lines.push(
      warn(
        `Active domains or output folder changed (${nextDomains.join(", ")} -> ${nextOutDir}/). Please update the routing table in AGENTS.md manually if needed.`
      )
    );
  }
  io.stdout(lines.join("\n"));
  return 0;
}

// cli/src/commands/update.ts
function runUpdate(options = {}) {
  const io = options.io ?? defaultIO;
  const projectRoot = options.projectRoot ?? process.cwd();
  const catalogDir = options.catalogDir ?? process.env.DATA_PLAYBOOK_CATALOG ?? resolvePackageRoot();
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
        `No ${MANIFEST_FILENAME} found in ${projectRoot}. Run "data-playbook init" first to initialize this project.`
      )
    );
    return 1;
  }
  const catalog = loadCatalog(catalogDir);
  const resolved = resolveSelection(catalog, {
    activeDomains: manifest.domains,
    selectedModuleIds: manifest.selected
  });
  if (!resolved.ok) {
    io.stderr(
      [
        error("Failed to resolve selection from .guides.json:"),
        formatResolutionErrors(resolved.errors)
      ].join("\n")
    );
    return 1;
  }
  const compiled = compileGuides({
    resolved,
    catalogVersion: catalog.version,
    presetId: manifest.preset,
    specDir: manifest.specDir
  });
  const writeResult = writeGeneratedGuides(projectRoot, manifest.outDir, compiled);
  const manifestPath = writeManifest(projectRoot, {
    ...manifest,
    catalogVersion: catalog.version,
    domains: resolved.activeDomains,
    resolved: resolved.resolvedIds
  });
  io.stdout(
    [
      heading("data-playbook update complete"),
      success(
        `Re-compiled ${compiled.length} guide(s) in ${manifest.outDir}/ (${writeResult.written.length} updated, ${writeResult.unchanged.length} unchanged)`
      ),
      success(`Manifest updated: ${manifestPath} (catalog v${catalog.version})`),
      info(`AGENTS.md and ${manifest.specDir}/ were not modified.`)
    ].join("\n")
  );
  return 0;
}

// cli/src/core/validator.ts
import { existsSync as existsSync8, readFileSync as readFileSync7, readdirSync as readdirSync2 } from "fs";
import { join as join6, resolve as resolve8 } from "path";
import yaml3 from "js-yaml";
var CONTEXT_LEAK_PATTERNS = [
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
  { label: "paket emas", regex: /paket\s+emas/i }
];
function compareText4(a, b) {
  return a < b ? -1 : a > b ? 1 : 0;
}
function collectFiles2(dir, predicate) {
  if (!existsSync8(dir)) {
    return [];
  }
  const entries = readdirSync2(dir, { withFileTypes: true }).sort(
    (a, b) => compareText4(a.name, b.name)
  );
  const results = [];
  for (const entry of entries) {
    const fullPath = join6(dir, entry.name);
    if (entry.isDirectory()) {
      results.push(...collectFiles2(fullPath, predicate));
    } else if (entry.isFile() && predicate(entry.name)) {
      results.push(fullPath);
    }
  }
  return results;
}
function scanContextLeakage(filePath, errors) {
  const lines = readFileSync7(filePath, "utf8").replace(/\r\n/g, "\n").split("\n");
  for (let i = 0; i < lines.length; i++) {
    const line = lines[i];
    for (const pattern of CONTEXT_LEAK_PATTERNS) {
      if (pattern.regex.test(line)) {
        errors.push({
          severity: "error",
          code: "context_leakage",
          filePath,
          message: `Line ${i + 1}: forbidden project-specific keyword "${pattern.label}" detected`
        });
      }
    }
  }
}
function validateCatalog(rootDir) {
  const resolvedRoot = resolve8(rootDir);
  const errors = [];
  const warnings = [];
  if (!existsSync8(resolvedRoot)) {
    errors.push({
      severity: "error",
      code: "missing_root",
      filePath: resolvedRoot,
      message: `Catalog root directory does not exist: ${resolvedRoot}`
    });
    return {
      ok: false,
      rootDir: resolvedRoot,
      moduleCount: 0,
      presetCount: 0,
      errors,
      warnings
    };
  }
  const moduleFiles = collectFiles2(join6(resolvedRoot, "modules"), (name) => name.endsWith(".md"));
  const presetFiles = collectFiles2(
    join6(resolvedRoot, "presets"),
    (name) => name.endsWith(".yaml") || name.endsWith(".yml")
  );
  const templateFiles = collectFiles2(
    join6(resolvedRoot, "templates"),
    (name) => name.endsWith(".tmpl") || name.endsWith(".md")
  );
  for (const templateFile of templateFiles) {
    scanContextLeakage(templateFile, errors);
  }
  const moduleMap = /* @__PURE__ */ new Map();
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
          message: `Duplicate module ID "${mod.frontmatter.id}" (also defined in ${existing.filePath})`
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
            message: `Module "${mod.frontmatter.id}" (target: ${fragment.target}) has no checklist items`
          });
        } else if (fragment.checklist.length < 2) {
          warnings.push({
            severity: "warning",
            code: "short_checklist",
            filePath,
            message: `Module "${mod.frontmatter.id}" (target: ${fragment.target}) has fewer than 2 checklist items`
          });
        }
      }
    } catch (err) {
      errors.push({
        severity: "error",
        code: "invalid_module",
        filePath,
        message: err instanceof Error ? err.message : String(err)
      });
    }
  }
  const presetMap = /* @__PURE__ */ new Map();
  for (const filePath of presetFiles) {
    scanContextLeakage(filePath, errors);
    try {
      const raw = yaml3.load(readFileSync7(filePath, "utf8"));
      const parsed = PresetSchema.safeParse(raw);
      if (!parsed.success) {
        const details = parsed.error.issues.map((issue) => `${issue.path.join(".") || "(root)"}: ${issue.message}`).join("; ");
        errors.push({
          severity: "error",
          code: "invalid_preset",
          filePath,
          message: `Invalid preset schema: ${details}`
        });
        continue;
      }
      const existing = presetMap.get(parsed.data.id);
      if (existing) {
        errors.push({
          severity: "error",
          code: "duplicate_preset_id",
          filePath,
          message: `Duplicate preset ID "${parsed.data.id}" (also defined in ${existing.filePath})`
        });
        continue;
      }
      presetMap.set(parsed.data.id, { filePath, config: parsed.data });
    } catch (err) {
      errors.push({
        severity: "error",
        code: "invalid_preset",
        filePath,
        message: err instanceof Error ? err.message : String(err)
      });
    }
  }
  const modules = Array.from(moduleMap.values());
  const presets = Array.from(presetMap.values());
  const representedDomains = new Set(modules.map((m) => m.frontmatter.domain));
  for (const domain of representedDomains) {
    const coreId = domain === "bridge" ? "bridges/conventions/_core" : `${domain}/_core`;
    if (!moduleMap.has(coreId)) {
      errors.push({
        severity: "error",
        code: "missing_core",
        filePath: join6(resolvedRoot, "modules"),
        message: `Missing required core module "${coreId}" for domain "${domain}"`
      });
    }
  }
  const knownRefs = /* @__PURE__ */ new Set();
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
          message: `Module "${mod.frontmatter.id}" requires unknown module or capability "${req}"`
        });
      }
    }
    for (const conflict of mod.frontmatter.conflicts) {
      if (!knownRefs.has(conflict)) {
        errors.push({
          severity: "error",
          code: "broken_reference",
          filePath: mod.filePath,
          message: `Module "${mod.frontmatter.id}" conflicts with unknown module or capability "${conflict}"`
        });
        continue;
      }
      const targetMod = moduleMap.get(conflict);
      if (targetMod) {
        const modTokens = /* @__PURE__ */ new Set([mod.frontmatter.id, ...mod.frontmatter.provides]);
        const hasReciprocal = targetMod.frontmatter.conflicts.some((c) => modTokens.has(c));
        if (!hasReciprocal) {
          errors.push({
            severity: "error",
            code: "asymmetric_conflict",
            filePath: mod.filePath,
            message: `Asymmetric conflict: "${mod.frontmatter.id}" conflicts with "${conflict}", but "${conflict}" does not declare a reciprocal conflict`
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
          message: `Module "${mod.frontmatter.id}" auto_includes unknown module ID "${inc}"`
        });
      }
    }
  }
  const catalogView = {
    rootDir: resolvedRoot,
    version: "0.0.0",
    modules,
    presets,
    getModule: (id) => moduleMap.get(id),
    getModulesByDomain: (domain) => modules.filter((m) => m.frontmatter.domain === domain),
    getGroupsForDomain: (domain) => Array.from(
      new Set(modules.filter((m) => m.frontmatter.domain === domain).map((m) => m.frontmatter.group))
    ),
    getPreset: (id) => presetMap.get(id)
  };
  for (const preset of presets) {
    const resolved = resolveSelection(catalogView, {
      activeDomains: preset.config.domains,
      selectedModuleIds: preset.config.modules
    });
    if (!resolved.ok) {
      for (const err of resolved.errors) {
        errors.push({
          severity: "error",
          code: "preset_resolution",
          filePath: preset.filePath,
          message: `Preset "${preset.config.id}": ${err.message}`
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
    warnings
  };
}

// cli/src/commands/validate.ts
function runValidate(options = {}) {
  const io = options.io ?? defaultIO;
  const catalogDir = options.catalogDir ?? process.env.DATA_PLAYBOOK_CATALOG ?? resolvePackageRoot();
  const report = validateCatalog(catalogDir);
  if (options.json) {
    io.stdout(JSON.stringify(report, null, 2));
    return report.ok ? 0 : 1;
  }
  const lines = [
    heading("Catalog Validation"),
    `  Root: ${report.rootDir}`,
    `  Modules: ${report.moduleCount} | Presets: ${report.presetCount}`
  ];
  if (report.warnings.length > 0) {
    lines.push("", warn(`${report.warnings.length} warning(s):`));
    lines.push(formatValidationIssues(report.warnings));
  }
  if (report.errors.length > 0) {
    lines.push("", error(`${report.errors.length} error(s):`));
    lines.push(formatValidationIssues(report.errors));
    io.stderr(lines.join("\n"));
    return 1;
  }
  lines.push("", success("Catalog is valid with 0 errors."));
  io.stdout(lines.join("\n"));
  return 0;
}

// cli/src/index.ts
function readCliVersion() {
  const { packageJsonPath } = getPackagePaths();
  const parsed = JSON.parse(readFileSync8(packageJsonPath, "utf8"));
  return parsed.version ?? "0.0.0";
}
function createProgram(io = defaultIO) {
  const program = new Command();
  program.name("data-playbook").description(
    "Modular Data Engineering playbook & CLI composer with strict SPEC vs GUIDE separation"
  ).version(readCliVersion());
  program.command("kickoff").description(
    "Create SPEC_CHECKLIST.md, PLAYBOOK_FORM.md, and paired docs/spec/*_SPEC.md templates for Stage 1"
  ).option("-d, --out-dir <dir>", "Target folder for kickoff files (default: current directory)").option("-p, --preset <id>", "Pre-fill PLAYBOOK_FORM.md and SPEC domains from a preset").option("--domains <csv>", "Comma-separated active domains for paired SPEC templates").option("--guide-out <dir>", "Default guide output folder written into forms", "docs/guide").option("--spec-dir <dir>", "Target directory for paired SPEC templates", "docs/spec").option("--checklist-only", "Only write SPEC_CHECKLIST.md without form or SPEC templates").option("--no-spec-templates", "Skip creating paired docs/spec/*_SPEC.md templates").option("--force", "Overwrite existing kickoff files").option("--catalog <dir>", "Override catalog root directory").action((opts) => {
    const code = runKickoff({
      outDir: opts.outDir,
      preset: opts.preset,
      domains: opts.domains,
      guideOut: opts.guideOut,
      specDir: opts.specDir,
      checklistOnly: opts.checklistOnly,
      noSpecTemplates: opts.specTemplates === false,
      force: opts.force,
      catalogDir: opts.catalog,
      io
    });
    process.exitCode = code;
  });
  program.command("form").description("Generate a fillable PLAYBOOK_FORM.md, playbook.form.yaml, or standalone HTML form").option("-f, --format <format>", "Form format: md, yaml, or web", "md").option("-p, --preset <id>", "Pre-fill form checkboxes from a preset").option("-o, --out <path>", "Output file path").option("--guide-out <dir>", "Default guide output folder written into the form", "docs/guide").option("--spec-dir <dir>", "Default paired SPEC folder written into the form", "docs/spec").option("--force", "Overwrite existing form file").option("--catalog <dir>", "Override catalog root directory").action((opts) => {
    const code = runForm({
      format: opts.format,
      preset: opts.preset,
      out: opts.out,
      guideOut: opts.guideOut,
      specDir: opts.specDir,
      force: opts.force,
      catalogDir: opts.catalog,
      io
    });
    process.exitCode = code;
  });
  program.command("init").description("Initialize guides, .guides.json, and paired AGENTS.md in the current project").option("-c, --config <path>", "Initialize from PLAYBOOK_FORM.md or playbook.form.yaml").option("-p, --preset <id>", "Use a predefined preset").option(
    "-d, --domains <csv>",
    "Comma-separated active domains (ingestion,warehouse,serving,consumption,orchestration,observability,git,ops)"
  ).option("-m, --modules <csv>", "Comma-separated module IDs to select").option("-o, --out <dir>", "Output directory for generated guides (default: docs/guide)").option("--spec-dir <dir>", "Directory of paired project SPEC docs (default: docs/spec)").option("-y, --yes", "Run non-interactively without prompts").option("--dry-run", "Validate and preview output without writing files").option("--force-agents", "Overwrite existing AGENTS.md").option("--catalog <dir>", "Override catalog root directory").action(async (opts) => {
    const code = await runInit({
      config: opts.config,
      preset: opts.preset,
      domains: opts.domains,
      modules: opts.modules,
      out: opts.out,
      specDir: opts.specDir,
      yes: opts.yes,
      dryRun: opts.dryRun,
      forceAgents: opts.forceAgents,
      catalogDir: opts.catalog,
      io
    });
    process.exitCode = code;
  });
  program.command("update").description("Re-compile active guides from .guides.json without touching AGENTS.md or docs/spec/").option("--catalog <dir>", "Override catalog root directory").action((opts) => {
    const code = runUpdate({
      catalogDir: opts.catalog,
      io
    });
    process.exitCode = code;
  });
  program.command("reconfigure").description("Modify module/domain selection in .guides.json and re-compile guides").option("--add <csv>", "Comma-separated module IDs to add").option("--remove <csv>", "Comma-separated module IDs to remove").option("-d, --domains <csv>", "Comma-separated active domains").option("-o, --out <dir>", "Update output directory").option("-y, --yes", "Run non-interactively without prompts").option("--catalog <dir>", "Override catalog root directory").action(async (opts) => {
    const code = await runReconfigure({
      add: opts.add,
      remove: opts.remove,
      domains: opts.domains,
      out: opts.out,
      yes: opts.yes,
      catalogDir: opts.catalog,
      io
    });
    process.exitCode = code;
  });
  program.command("list").description("List available presets and modules in the catalog").option("-d, --domain <domain>", "Filter modules by domain or bridge").option("--json", "Output machine-readable JSON").option("--catalog <dir>", "Override catalog root directory").action((opts) => {
    const code = runList({
      domain: opts.domain,
      json: opts.json,
      catalogDir: opts.catalog,
      io
    });
    process.exitCode = code;
  });
  program.command("validate").description("Validate catalog integrity, conflict symmetry, presets, and anti-leakage rules").option("--json", "Output machine-readable JSON").option("--catalog <dir>", "Override catalog root directory").action((opts) => {
    const code = runValidate({
      json: opts.json,
      catalogDir: opts.catalog,
      io
    });
    process.exitCode = code;
  });
  return program;
}
async function runCli(argv = process.argv, io = defaultIO) {
  const program = createProgram(io);
  await program.parseAsync(argv);
}
function isDirectEntry() {
  if (!process.argv[1]) {
    return false;
  }
  try {
    return realpathSync(fileURLToPath2(import.meta.url)) === realpathSync(process.argv[1]);
  } catch {
    return false;
  }
}
if (isDirectEntry()) {
  runCli().catch((err) => {
    defaultIO.stderr(error(err instanceof Error ? err.message : String(err)));
    process.exitCode = 1;
  });
}
export {
  createProgram,
  runCli
};
