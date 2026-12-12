# `data-playbook`

**EN:** Modular Data Engineering playbook & Node.js/TypeScript CLI composer that generates clean, stack-specific technical guides (`INGESTION_GUIDE.md`, `WAREHOUSE_GUIDE.md`, `SERVING_GUIDE.md`, `CONSUMPTION_GUIDE.md`, `ORCHESTRATION_GUIDE.md`, `OBSERVABILITY_GUIDE.md`, `GIT_GUIDE.md`, `OPS_GUIDE.md`) paired with strict project-only SPEC templates — zero context leakage and zero SPEC/GUIDE duplication.

**ID:** Katalog panduan teknis modular Data Engineering lintas 8 domain (`ingestion`, `warehouse`, `serving`, `consumption`, `orchestration`, `observability`, `git`, `ops`, plus modul lintas-domain `bridges`) beserta **Node.js/TypeScript CLI Composer** untuk AI coding agent. Dirancang dengan **pemisahan tegas SPEC vs GUIDE**: spesifikasi bisnis, inventaris sumber/jadwal, skema tabel, KPI, SLA, dan threshold observability hidup di `docs/spec/*_SPEC.md`, sedangkan aturan eksekusi teknis AI dikompilasi deterministik ke `docs/guide/*_GUIDE.md`.

## Mengapa `data-playbook`? / Why `data-playbook`?

- **Batas Tegas SPEC vs GUIDE (Berpasangan 1-to-1):**
  - 6 domain data & observability inti memiliki pasangan `docs/spec/*_SPEC.md` <-> `docs/guide/*_GUIDE.md` + 1 dokumen induk `docs/spec/PROJECT_SPEC.md`.
  - Domain `git` dan `ops` **tidak** memiliki file SPEC (`GIT_GUIDE.md` dan `OPS_GUIDE.md` murni aturan eksekusi).
  - `AGENTS.md` di root proyek menjadi tabel routing yang langsung memasangkan SPEC dan GUIDE untuk tiap domain aktif.
- **Pre-Deploy Testing per Domain + Runtime Data Quality (Bridge):**
  - Setiap 5 domain data inti memiliki opsi strategi testing pre-deploy (`light` / `standard` / `strict`) yang sinkron dengan PR CI, terpisah tegas dari *runtime data quality* (`bridges/quality`).
- **Cross-Domain Bridges:** Satu pilihan (Data Quality `light/standard/strict`, PII Governance `none/mask-at-transform/strip-at-ingestion`, Data Contract, Data Lineage) otomatis menyinkronkan aturan di seluruh guide terdampak.
- **Kompatibilitas Dinamis:** Mesin resolver dengan capability tags mencegah kombinasi yang bertabrakan (mis. `single-app` + `multi-cadence`, `elt` tanpa tool SQL push-down, `cdc` tanpa engine CDC, `lightweight-scheduler` + `asset-based`, `single-tenant` + `tenant-rls-isolated`).
- **Deterministik & Non-Destruktif:** Output bebas timestamp volatile, dan perintah `update` maupun `reconfigure` **tidak pernah menimpa `AGENTS.md` maupun `docs/spec/*.md`**.

---

## Alur 2 Tahap untuk Proyek Data Engineering Baru

### Tahap 1: Kickoff Diskusi SPEC (Unduh Checklist, Form & Kerangka `docs/spec/`)
Jalankan 1 perintah di folder proyek baru:

```bash
pnpm dlx github:Ardiyanto24/data-playbook kickoff
```

Perintah ini menghasilkan:
- `SPEC_CHECKLIST.md` (panduan wawancara Tahap 1 bebas modul `_core` dan dilengkapi pagar anti-duplikasi SPEC vs GUIDE)
- `PLAYBOOK_FORM.md` (formulir pemetaan pilihan stack ke modul `data-playbook`)
- `docs/spec/PROJECT_SPEC.md` + 6 kerangka `docs/spec/{INGESTION,WAREHOUSE,SERVING,CONSUMPTION,ORCHESTRATION,OBSERVABILITY}_SPEC.md` *(non-destruktif; tanpa `GIT_SPEC.md` maupun `OPS_SPEC.md`)*

Lalu minta AI coding agent di proyek Anda:
> *"Baca `SPEC_CHECKLIST.md` dan pandu saya berdiskusi bertahap untuk mengisi `docs/spec/PROJECT_SPEC.md` beserta 6 dokumen `*_SPEC.md`. Patuhi pagar batas SPEC vs GUIDE: tulis spesifikasi bisnis/sumber/tabel/jadwal/SLA/threshold proyek ini tanpa menyalin ulang aturan teknis GUIDE."*

### Tahap 2: Petakan ke Form & Kompilasi `docs/guide/*_GUIDE.md`
Setelah seluruh keputusan kritis di `docs/spec/*.md` berstatus `[Putusan]`, centang `- [x]` pada [PLAYBOOK_FORM.md](./PLAYBOOK_FORM.md) (atau pilih secara visual di [Web Form `data-playbook`](./docs/index.html)), lalu jalankan:

```bash
# Pratinjau kombinasi & daftar file tanpa menulis file ke disk
pnpm dlx github:Ardiyanto24/data-playbook init --config PLAYBOOK_FORM.md --dry-run

# Kompilasi panduan teknis final (docs/guide/*_GUIDE.md + AGENTS.md + .guides.json)
pnpm dlx github:Ardiyanto24/data-playbook init --config PLAYBOOK_FORM.md
```

---

## Penggunaan Cepat (`pnpm dlx`)

Prasyarat: **Node.js >= 20** dan **`pnpm`**.

```bash
# Inisialisasi interaktif (wizard preset atau custom)
pnpm dlx github:Ardiyanto24/data-playbook init

# Inisialisasi non-interaktif dengan preset
pnpm dlx github:Ardiyanto24/data-playbook init --preset vps-clickhouse-pg-serving --yes

# Inisialisasi proyek parsial (mis. Warehouse + Serving + Git saja)
pnpm dlx github:Ardiyanto24/data-playbook init \
  --domains warehouse,serving,git \
  --modules warehouse/paradigm/elt,warehouse/transform/dbt,warehouse/engine/duckdb,serving/store/postgres-serving \
  --yes

# Perbarui *_GUIDE.md dari .guides.json tanpa menyentuh AGENTS.md atau docs/spec/
pnpm dlx github:Ardiyanto24/data-playbook update

# Ubah domain/modul proyek lama
pnpm dlx github:Ardiyanto24/data-playbook reconfigure
pnpm dlx github:Ardiyanto24/data-playbook reconfigure --add consumption/addons/semantic-metric-layer --yes

# Lihat katalog preset & 144 modul
pnpm dlx github:Ardiyanto24/data-playbook list
pnpm dlx github:Ardiyanto24/data-playbook list --domain ingestion --json
```

---

## Daftar Perintah CLI

| Perintah | Deskripsi | Flag Utama |
|---|---|---|
| `kickoff` | Membuat `SPEC_CHECKLIST.md`, `PLAYBOOK_FORM.md`, dan kerangka berpasangan `docs/spec/*_SPEC.md` (tanpa `GIT_SPEC`/`OPS_SPEC`) | `--out-dir`, `--preset`, `--domains`, `--spec-dir`, `--guide-out`, `--checklist-only`, `--no-spec-templates`, `--force` |
| `form` | Membuat formulir `PLAYBOOK_FORM.md`, `playbook.form.yaml`, atau HTML mandiri offline | `--format <md\|yaml\|web>`, `--preset`, `--out`, `--guide-out`, `--spec-dir`, `--force` |
| `init` | Mengompilasi `docs/guide/*_GUIDE.md`, `.guides.json`, dan `AGENTS.md` berpasangan | `--config`, `--dry-run`, `--preset`, `--domains`, `--modules`, `--out`, `--spec-dir`, `--yes`, `--force-agents` |
| `update` | Mengompilasi ulang panduan aktif dari `.guides.json` (**tidak menyentuh `AGENTS.md` maupun `docs/spec/`**) | `--catalog` |
| `reconfigure` | Mengubah pilihan domain/modul di `.guides.json` lalu mengompilasi ulang panduan (**non-destruktif**) | `--add`, `--remove`, `--domains`, `--out`, `--yes` |
| `list` | Menampilkan preset dan 144 modul terkelompok per domain/grup | `--domain <domain\|bridge>`, `--json` |
| `validate` | Memvalidasi integritas katalog (frontmatter, ID unik, `_core`, simetri `conflicts`, resolusi preset, anti-leakage) | `--json`, `--catalog` |

---

## 4 Preset Siap Pakai

| Preset ID | Domain Aktif | Stack Utama |
|---|---|---|
| `vps-clickhouse-pg-serving` | 8 domain | `dlt` + Python (`isolated-extractors`, `multi-cadence`, MinIO raw JSON, `quarantine-dlq`), ClickHouse VPS + `dbt` (Medallion, Kimball+OBT, SCD2), PostgreSQL Serving (`multi-cadence-push`, `rolling-hot-window`, Atomic Swap + Partition Replace), Data API OpenAPI + Direct BI View, Dagster asset-based, Observability penuh (`metrics-and-otel`, `full-audit-ledger`, 4 data-signals, `sla-tiered-runbook`), Testing `standard`/`strict`, `dq-standard`, `pii-mask-at-transform`, `contract-enforced` |
| `duckdb-dbt-pg-lite` | 8 domain | `dlt` + Python (`modular-monolith`, `multi-cadence`), DuckDB + `dbt` (Staging-Int-Mart, OBT, SCD1), PostgreSQL Serving via `DuckDB ATTACH`, Direct DB View, Kestra di 1 VPS, Observability ringan (`logs-only`, `sync-status-only`, `basic-webhook`), Testing `light`/`standard`, `dq-light`, `solo` |
| `pg-all-in-one-mvp` | 8 domain | Python + SQL `COPY` (`single-app`, `uniform-cadence`), PostgreSQL DWH + `dbt` (2-layer Kimball), `same-engine-serving-schema`, Direct DB View, Lightweight Scheduler (`Cron`/`Ofelia`), Observability ringan (`logs-only`, `sync-status-only`, `freshness-sla` + `reconciliation-drift`, `basic-webhook`), Testing `light`/`standard`, `dq-standard`, `solo` |
| `bigquery-airflow-cloud` | 8 domain | Airbyte + `dlt` + CDC (`isolated-extractors`, `multi-cadence`), BigQuery + `dbt` (`domain-modular`, `multi-tenant`, SCD2), Multi-Store Serving (Postgres + Direct BigQuery), Data API OpenAPI + Semantic Layer + RLS, Apache Airflow K8s, Testing `strict` penuh, Observability penuh (`metrics-and-otel`, `full-audit-ledger`, `sla-tiered-runbook`), `dq-strict`, `pii-strip-at-ingestion`, `lineage-central-catalog`, `ci-ephemeral-slim`, `cost-cloud-finops` |

---

## Struktur Output pada Proyek Target

```text
my-data-project/
├── AGENTS.md                        # Peta routing: memasangkan SPEC <-> GUIDE per domain (tidak ditimpa saat update)
├── .guides.json                     # Manifest versi katalog, outDir, specDir, domain aktif, dan daftar modul
└── docs/
    ├── spec/                        # Spesifikasi proyek (APA & KENAPA)
    │   ├── PROJECT_SPEC.md          # Induk lintas-domain
    │   ├── INGESTION_SPEC.md
    │   ├── WAREHOUSE_SPEC.md
    │   ├── SERVING_SPEC.md
    │   ├── CONSUMPTION_SPEC.md
    │   ├── ORCHESTRATION_SPEC.md
    │   └── OBSERVABILITY_SPEC.md
    └── guide/                       # Aturan eksekusi AI (BAGAIMANA — auto-generated)
        ├── INGESTION_GUIDE.md
        ├── WAREHOUSE_GUIDE.md
        ├── SERVING_GUIDE.md
        ├── CONSUMPTION_GUIDE.md
        ├── ORCHESTRATION_GUIDE.md
        ├── OBSERVABILITY_GUIDE.md
        ├── GIT_GUIDE.md             # Murni aturan (tanpa GIT_SPEC.md)
        └── OPS_GUIDE.md             # Murni aturan (tanpa OPS_SPEC.md)
```

---

## Struktur Katalog `data-playbook`

Total katalog: **168 modul** (`ingestion: 32`, `warehouse: 31`, `serving: 26`, `consumption: 15`, `orchestration: 22`, `observability: 13`, `bridge: 11`, `git: 9`, `ops: 9`) + **4 preset** + **7 template SPEC**.

### Verifikasi Lokal Sebelum Commit

```bash
pnpm install
pnpm typecheck
pnpm validate
pnpm test
pnpm build
pnpm generate-forms
```

---

## Versioning & Rilis

- Mengikuti **Semantic Versioning (`MAJOR.MINOR.PATCH`)** di `package.json` dan [CHANGELOG.md](./CHANGELOG.md).
- Setiap perubahan pada `cli/src/**` atau `modules/**` wajib menjalankan `pnpm build` dan `pnpm generate-forms` serta men-commit pembaruan `cli/dist/index.js`, `SPEC_CHECKLIST.md`, `PLAYBOOK_FORM.md`, `playbook.form.yaml`, dan `docs/index.html` (diverifikasi otomatis di CI lewat `git diff --exit-code`).
