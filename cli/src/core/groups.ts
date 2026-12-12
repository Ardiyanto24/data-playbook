import {
  DOMAIN_GUIDE_FILES,
  DOMAIN_SPEC_FILES,
  isSpecDomain,
  type Domain,
  type ModuleDomain,
} from "./schema.js";

export const DOMAIN_SECTION_ORDER: readonly ModuleDomain[] = [
  "ingestion",
  "warehouse",
  "serving",
  "consumption",
  "orchestration",
  "observability",
  "bridge",
  "git",
  "ops",
];

export interface DomainDisplayMeta {
  id: ModuleDomain;
  label: string;
  hint: string;
  description: string;
  guideFile: string | null;
  specFile: string | null;
}

export const DOMAIN_META: Readonly<Record<ModuleDomain, DomainDisplayMeta>> = {
  ingestion: {
    id: "ingestion",
    label: "Ingestion",
    hint: DOMAIN_GUIDE_FILES.ingestion,
    description:
      "Penarikan data dari sumber ke raw/landing: engine, topologi, cadence, sumber, pola tarik, schema drift, & bad records.",
    guideFile: DOMAIN_GUIDE_FILES.ingestion,
    specFile: DOMAIN_SPEC_FILES.ingestion,
  },
  warehouse: {
    id: "warehouse",
    label: "Warehouse & Transform",
    hint: DOMAIN_GUIDE_FILES.warehouse,
    description:
      "Arsitektur DWH (ETL/ELT, layering, modeling, topologi), storage engine, tool transformasi, tenancy, & SCD.",
    guideFile: DOMAIN_GUIDE_FILES.warehouse,
    specFile: DOMAIN_SPEC_FILES.warehouse,
  },
  serving: {
    id: "serving",
    label: "Serving Layer",
    hint: DOMAIN_GUIDE_FILES.serving,
    description:
      "Topologi serving store, push cadence, DDL, retensi hot-window, target store, pusher, & strategi sync zero-downtime.",
    guideFile: DOMAIN_GUIDE_FILES.serving,
    specFile: DOMAIN_SPEC_FILES.serving,
  },
  consumption: {
    id: "consumption",
    label: "Consumption (App & BI)",
    hint: DOMAIN_GUIDE_FILES.consumption,
    description:
      "Jalur akses ke Serving (Direct DB View vs Data API OpenAPI), isolasi role/RLS, target konsumen BI/App, & add-ons.",
    guideFile: DOMAIN_GUIDE_FILES.consumption,
    specFile: DOMAIN_SPEC_FILES.consumption,
  },
  orchestration: {
    id: "orchestration",
    label: "Orchestration",
    hint: DOMAIN_GUIDE_FILES.orchestration,
    description:
      "Model eksekusi, DAG/Asset paradigm, engine orchestrator, trigger/sensor, parallelism/backfill, testing, & runtime.",
    guideFile: DOMAIN_GUIDE_FILES.orchestration,
    specFile: DOMAIN_SPEC_FILES.orchestration,
  },
  observability: {
    id: "observability",
    label: "Observability & Monitoring",
    hint: DOMAIN_GUIDE_FILES.observability,
    description:
      "Instrumentasi run_id lintas tahap, telemetry/tracing, tabel audit ledger, sinyal data observability, & SLA/alerting.",
    guideFile: DOMAIN_GUIDE_FILES.observability,
    specFile: DOMAIN_SPEC_FILES.observability,
  },
  bridge: {
    id: "bridge",
    label: "Bridges Lintas-Domain",
    hint: "Sinkronisasi Ingestion <-> DWH <-> Serving <-> Consumption <-> Ops",
    description:
      "Aturan berpasangan lintas-pipeline: disiplin Data Quality runtime, Governance & PII, Data Contract, serta Data Lineage.",
    guideFile: null,
    specFile: null,
  },
  git: {
    id: "git",
    label: "Git & CI/CD",
    hint: DOMAIN_GUIDE_FILES.git,
    description: "Branching, skala tim/CODEOWNERS, strategi versioning, & mode Data CI (tanpa file SPEC).",
    guideFile: DOMAIN_GUIDE_FILES.git,
    specFile: null,
  },
  ops: {
    id: "ops",
    label: "Infra & Ops",
    hint: DOMAIN_GUIDE_FILES.ops,
    description:
      "Topologi hosting VPS/Cloud/K8s, manajemen secret, & guardrail biaya/storage (tanpa file SPEC).",
    guideFile: DOMAIN_GUIDE_FILES.ops,
    specFile: null,
  },
};

export interface GroupDisplayMeta {
  title: string;
  description: string;
  order: number;
  multiple: boolean;
}

export const GROUP_META: Readonly<Record<string, GroupDisplayMeta>> = {
  // Ingestion
  "ingestion/engine": {
    title: "Tool / Engine Ingestion",
    description: "Engine penarikan data (dapat memilih lebih dari satu untuk multi-engine).",
    order: 10,
    multiple: true,
  },
  "ingestion/topology": {
    title: "Arsitektur / Topologi Ingestion",
    description: "Bentuk aplikasi & isolasi runtime penarikan data.",
    order: 20,
    multiple: false,
  },
  "ingestion/cadence": {
    title: "Model Jadwal Penarikan (Cadence)",
    description: "Jadwal seragam seluruh sumber atau berbeda per kelompok endpoint/modul.",
    order: 30,
    multiple: false,
  },
  "ingestion/sources": {
    title: "Jenis Sumber Data",
    description: "Klasifikasi sumber data yang ditarik (bisa campuran dalam satu proyek).",
    order: 40,
    multiple: true,
  },
  "ingestion/pattern": {
    title: "Pola Penarikan Data",
    description: "Strategi tarik data per resource/endpoint group.",
    order: 50,
    multiple: true,
  },
  "ingestion/landing": {
    title: "Zona Pendaratan (Landing Zone)",
    description: "Langsung ke tabel raw DWH atau melalui Object Storage immutable.",
    order: 60,
    multiple: false,
  },
  "ingestion/schema-drift": {
    title: "Kebijakan Perubahan Skema (Schema Drift)",
    description: "Sikap pipeline saat skema sumber berubah.",
    order: 70,
    multiple: false,
  },
  "ingestion/bad-records": {
    title: "Penanganan Data Rusak (Bad Records)",
    description: "Batalkan seluruh batch atau alihkan baris cacat ke quarantine/DLQ.",
    order: 80,
    multiple: false,
  },
  "ingestion/testing": {
    title: "Level Testing Ingestion (Pre-Deploy Dev & CI)",
    description: "Kedalaman unit test, mock HTTP, integration test Docker lokal, dan uji idempotency/backfill.",
    order: 90,
    multiple: false,
  },

  // Warehouse
  "warehouse/paradigm": {
    title: "Paradigma Alur Transformasi",
    description: "Urutan Extract-Load-Transform (ELT push-down, ETL eksternal, atau Hybrid EtLT).",
    order: 10,
    multiple: false,
  },
  "warehouse/layering": {
    title: "Arsitektur Layering Data",
    description: "Lapisan pematangan data di dalam DWH/Lakehouse.",
    order: 20,
    multiple: false,
  },
  "warehouse/modeling": {
    title: "Paradigma Data Modeling",
    description: "Bentuk tabel analitik inti dan mart.",
    order: 30,
    multiple: false,
  },
  "warehouse/topology": {
    title: "Topologi Proyek DWH",
    description: "Struktur monolitik per layer atau modular per domain bisnis.",
    order: 40,
    multiple: false,
  },
  "warehouse/engine": {
    title: "Engine Storage DWH / Lakehouse",
    description: "Engine penyimpanan dan komputasi analitik utama.",
    order: 50,
    multiple: false,
  },
  "warehouse/transform": {
    title: "Tool / Engine Transformasi",
    description: "Tool penulisan transformasi (dapat dikombinasikan, mis. dbt + Python).",
    order: 60,
    multiple: true,
  },
  "warehouse/tenancy": {
    title: "Model Tenancy DWH",
    description: "Single-tenant internal atau multi-tenant dengan isolasi tenant_id.",
    order: 70,
    multiple: false,
  },
  "warehouse/scd": {
    title: "Pola Historis Dimensi (SCD)",
    description: "Overwrite terbaru (SCD Type 1) atau simpan riwayat perubahan (SCD Type 2).",
    order: 80,
    multiple: false,
  },
  "warehouse/testing": {
    title: "Level Testing Warehouse (Pre-Deploy Dev & CI)",
    description: "Kedalaman SQL unit test, uji kesetaraan incremental vs full-refresh, isolasi tenant, dan regression mart.",
    order: 90,
    multiple: false,
  },

  // Serving
  "serving/topology": {
    title: "Topologi Serving Layer",
    description: "Serving DB terpisah, schema pada engine DWH yang sama, atau multi-store.",
    order: 10,
    multiple: false,
  },
  "serving/cadence": {
    title: "Model Jadwal Push Serving",
    description: "Gelombang push seragam atau multi-cadence per kelompok tabel/mart.",
    order: 20,
    multiple: false,
  },
  "serving/ddl": {
    title: "Pengelolaan DDL & Skema Serving",
    description: "Migrasi SQL berversi atau deklaratif dikelola loader.",
    order: 30,
    multiple: false,
  },
  "serving/retention": {
    title: "Kebijakan Retensi Serving",
    description: "Simpan histori penuh atau jendela data panas (rolling hot window).",
    order: 40,
    multiple: false,
  },
  "serving/store": {
    title: "Target Serving Store",
    description: "Penyimpanan baca untuk App dan BI (multi-select untuk polyglot serving).",
    order: 50,
    multiple: true,
  },
  "serving/pusher": {
    title: "Tool / Engine Push (DWH -> Serving)",
    description: "Mekanisme transfer data matang dari DWH ke Serving Store.",
    order: 60,
    multiple: true,
  },
  "serving/sync": {
    title: "Strategi Push / Sinkronisasi",
    description: "Pola pembaruan tabel serving secara zero-downtime dan idempoten.",
    order: 70,
    multiple: true,
  },
  "serving/testing": {
    title: "Level Testing Serving (Pre-Deploy Dev & CI)",
    description: "Kedalaman uji loader, atomic swap/merge lokal, rollback *_prev, ghost records, dan anti-lock.",
    order: 80,
    multiple: false,
  },

  // Consumption
  "consumption/access": {
    title: "Jalur Akses Utama ke Serving",
    description: "Direct Read-Only View dan/atau Backend Data API (OpenAPI) agar DB tidak terekspos.",
    order: 10,
    multiple: true,
  },
  "consumption/isolation": {
    title: "Model Isolasi Akses Konsumen",
    description: "Pemisahan role/quota per konsumen atau isolasi baris multi-tenant (RLS/JWT).",
    order: 20,
    multiple: false,
  },
  "consumption/targets": {
    title: "Target Konsumen (App & BI)",
    description: "Konsumen yang terhubung ke Serving Layer.",
    order: 30,
    multiple: true,
  },
  "consumption/addons": {
    title: "Pelengkap Consumption (Opsional)",
    description: "Semantic layer, embedded analytics, atau scheduled file export.",
    order: 40,
    multiple: true,
  },
  "consumption/testing": {
    title: "Level Testing Consumption (Pre-Deploy Dev & CI)",
    description: "Kedalaman uji kontrak view/OpenAPI, uji negatif hak akses/RLS, dan EXPLAIN ANALYZE jalur panas.",
    order: 50,
    multiple: false,
  },

  // Orchestration
  "orchestration/execution": {
    title: "Model Eksekusi Orchestrator",
    description: "Compute di worker orchestrator, thin orchestrator + container, atau hybrid push-down.",
    order: 10,
    multiple: false,
  },
  "orchestration/model": {
    title: "Paradigma Desain Pipeline",
    description: "Task-based DAG klasik atau Asset/Dataset-driven.",
    order: 20,
    multiple: false,
  },
  "orchestration/engine": {
    title: "Engine Orchestrator",
    description: "Platform penjadwalan dan orkestrasi pipeline.",
    order: 30,
    multiple: false,
  },
  "orchestration/trigger": {
    title: "Strategi Trigger & Sensor",
    description: "Pemicu eksekusi berdasarkan jadwal, event/file sensor, atau freshness aset.",
    order: 40,
    multiple: true,
  },
  "orchestration/parallelism": {
    title: "Pola Parallelism & Backfill",
    description: "Eksekusi sekuensial sederhana atau dynamic fan-out terpartisi.",
    order: 50,
    multiple: false,
  },
  "orchestration/runtime": {
    title: "Topologi Runtime Orchestrator",
    description: "Single-node VPS, multi-worker queue, atau Kubernetes/Managed Cloud.",
    order: 60,
    multiple: false,
  },
  "orchestration/testing": {
    title: "Level Testing Orchestration (Pre-Deploy Dev & CI)",
    description: "Kedalaman DAG integrity test, verifikasi kebijakan pool/timeout, uji circuit breaker, dan dry-run backfill.",
    order: 70,
    multiple: false,
  },

  // Observability
  "observability/telemetry": {
    title: "Stack Telemetry, Logging & Tracing",
    description: "Structured JSON logs, error tracking ber-PII scrub, atau Prometheus/Grafana/OpenTelemetry end-to-end.",
    order: 10,
    multiple: false,
  },
  "observability/audit-ledger": {
    title: "Tabel Audit & Metadata Ledger",
    description: "Pencatatan ringkasan eksekusi, hasil DQ, dan status sync ke tabel terstruktur yang mudah di-query.",
    order: 20,
    multiple: false,
  },
  "observability/data-signals": {
    title: "Sinyal Data & Infra Observability",
    description: "Sinyal deteksi silent data failure: SLA freshness, volume/schema drift, rekonsiliasi, & performa Serving/cost.",
    order: 30,
    multiple: true,
  },
  "observability/alerting": {
    title: "Kebijakan SLA, Alerting & Runbook",
    description: "Notifikasi gagal dasar atau SLA/freshness miss bertingkat anti-spam dengan tautan runbook.",
    order: 40,
    multiple: false,
  },

  // Bridges
  "bridge/quality": {
    title: "Disiplin Data Quality & Testing",
    description: "Kedalaman uji data, freshness, anomaly detection, dan rekonsiliasi lintas-pipeline.",
    order: 10,
    multiple: false,
  },
  "bridge/pii": {
    title: "Governance, PII & Data Privacy",
    description: "Kebijakan penanganan data pribadi sensitif dari Ingestion hingga Consumption.",
    order: 20,
    multiple: false,
  },
  "bridge/contract": {
    title: "Data Contract & Schema Evolution",
    description: "Kontrak pragmatis di hilir atau kontrak ketat tervalidasi CI end-to-end.",
    order: 30,
    multiple: false,
  },
  "bridge/lineage": {
    title: "Data Lineage & Catalog",
    description: "Lineage bawaan tool atau Data Catalog pusat (OpenLineage).",
    order: 40,
    multiple: false,
  },

  // Git
  "git/branching": {
    title: "Strategi Branching",
    description: "Alur branch pengembangan hingga rilis produksi.",
    order: 10,
    multiple: false,
  },
  "git/team": {
    title: "Skala Tim & Alur PR",
    description: "Solo ringan atau multi-role dengan CODEOWNERS lintas DE/AE/Consumer.",
    order: 20,
    multiple: false,
  },
  "git/versioning": {
    title: "Strategi Tag Versioning",
    description: "Tag tunggal monorepo atau scoped per micro-app/unit.",
    order: 30,
    multiple: false,
  },
  "git/data-ci": {
    title: "Strategi Data CI di Pull Request",
    description: "Static lint + unit test lokal atau Slim CI / ephemeral PR schema.",
    order: 40,
    multiple: false,
  },

  // Ops
  "ops/hosting": {
    title: "Topologi Infrastruktur & Hosting",
    description: "VPS Docker Compose, Cloud Managed Hybrid, atau Kubernetes Cluster.",
    order: 10,
    multiple: false,
  },
  "ops/secrets": {
    title: "Manajemen Secret",
    description: "Pengelolaan kredensial sumber, DWH, Serving, dan PII salt per environment.",
    order: 20,
    multiple: false,
  },
  "ops/cost": {
    title: "Disiplin Biaya & Storage Lifecycle",
    description: "Guard resource/disk VPS atau FinOps biaya query/storage cloud.",
    order: 30,
    multiple: false,
  },
};

export function getGroupMeta(domain: ModuleDomain, group: string): GroupDisplayMeta {
  const key = `${domain}/${group}`;
  const found = GROUP_META[key];
  if (found) {
    return found;
  }
  const title = group
    .split(/[-_]/)
    .filter(Boolean)
    .map((part) => part.charAt(0).toUpperCase() + part.slice(1))
    .join(" ");
  return {
    title,
    description: `Pilihan untuk grup ${key}.`,
    order: 999,
    multiple: group === "addons",
  };
}

export function isMultiSelectGroup(domain: ModuleDomain, group: string): boolean {
  return getGroupMeta(domain, group).multiple;
}

export function sortGroupNames(domain: ModuleDomain, groups: readonly string[]): string[] {
  return [...groups].sort((a, b) => {
    const orderDiff = getGroupMeta(domain, a).order - getGroupMeta(domain, b).order;
    if (orderDiff !== 0) return orderDiff;
    return a.localeCompare(b, "en");
  });
}

export function getDomainLabel(domain: Domain): { label: string; hint: string } {
  const meta = DOMAIN_META[domain];
  return { label: meta.label, hint: meta.hint };
}

export function getPairedSpecFile(domain: Domain): string | null {
  return isSpecDomain(domain) ? DOMAIN_SPEC_FILES[domain] : null;
}

export const CAPABILITY_LABELS: Readonly<Record<string, string>> = {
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
  "serving-store:file-export": "Target File / Object Storage Export",
};

export function formatRequirementLabel(ref: string): string {
  return CAPABILITY_LABELS[ref] ?? `\`${ref}\``;
}
