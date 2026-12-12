# Changelog

Semua perubahan penting pada repositori `data-playbook` dicatat di dokumen ini mengikuti format [Keep a Changelog](https://keepachangelog.com/en/1.1.0/) dan [Semantic Versioning](https://semver.org/).

## [1.1.0] - 2026-12-12

### Added
- **Strategi Testing Code & Pipeline Melekat per Domain (15 modul baru):**
  - `ingestion/testing/{light,standard,strict}` (mock HTTP pagination/429/token lock, integration test Docker DB/MinIO, uji idempotency & backfill 2x nol duplikat, quarantine & schema drift test).
  - `warehouse/testing/{light,standard,strict}` (SQL compile, SQL unit test `dbt`/SQLMesh/DuckDB untuk rumus bisnis & SCD, kesetaraan incremental vs full-refresh, isolasi tenant, regression snapshot mart).
  - `serving/testing/{light,standard,strict}` (bulk load check, atomic swap/merge lokal, rollback `*_prev`, ghost records/delete propagation, consistency group anti-lock).
  - `consumption/testing/{light,standard,strict}` (kontrak view/OpenAPI, uji negatif role `bi_reader`/`app_reader`, uji negatif RLS multi-tenant, `EXPLAIN ANALYZE` jalur panas).
  - `orchestration/testing/{light,standard,strict}` (DAG integrity test, policy enforcement `catchup=False`/timeout/pool, uji circuit breaker Quality Gate -> blokir `push_serving`, dry-run backfill).
  - Level `standard` & `strict` otomatis menyinkronkan gerbang PR CI ke `GIT_GUIDE.md`.
- **Domain ke-8: `observability` (`OBSERVABILITY_SPEC.md` <-> `OBSERVABILITY_GUIDE.md`, 13 modul baru):**
  - `observability/_core` (`run_id` lintas tahap, structured JSON logs, PII/secret scrubbing, format alert *actionable*).
  - `observability/telemetry/{logs-only,logs-and-error-tracking,metrics-and-otel}` (structured logs, Sentry ber-PII scrub, Prometheus/Grafana/OpenTelemetry `trace_id`).
  - `observability/audit-ledger/{none,sync-status-only,full-audit-ledger}` (`ops.pipeline_runs`, `ops.dq_results`, `ops.serving_sync_status`).
  - `observability/data-signals/{freshness-sla,volume-schema-drift,reconciliation-drift,serving-query-perf}`.
  - `observability/alerting/{basic-webhook,sla-tiered-runbook}`.
  - Template SPEC baru `templates/spec/OBSERVABILITY_SPEC.md.tmpl` (matriks tier SLA, threshold anomali data/infra/biaya, retensi audit ledger, kanal alert & runbook).

### Changed
- **Konsolidasi Anti-Duplikasi:** `ops/observability/*` dan `orchestration/sla/*` dipindahkan satu pintu ke domain `observability`; total katalog menjadi **168 modul** across **8 domain** (**6 pasangan SPEC <-> GUIDE** + `PROJECT_SPEC.md`, `GIT` & `OPS` tetap aturan murni).
- Seluruh 4 preset YAML diperbarui mencakup domain `observability` serta pilihan `testing` per domain.
- `SPEC_CHECKLIST.md`, `PLAYBOOK_FORM.md`, `playbook.form.yaml`, `docs/index.html`, dan matriks test 168 modul diperbarui.

## [1.0.0] - 2026-12-12

### Added
- **CLI Composer (`data-playbook`)** siap dijalankan langsung via `pnpm dlx github:Ardiyanto24/data-playbook <command>` dengan committed ESM bundle `cli/dist/index.js` ber-shebang `#!/usr/bin/env node`:
  - `kickoff`: menghasilkan `SPEC_CHECKLIST.md`, `PLAYBOOK_FORM.md`, serta kerangka berpasangan `docs/spec/PROJECT_SPEC.md` + 5 `docs/spec/*_SPEC.md` (non-destruktif; tanpa `GIT_SPEC.md` maupun `OPS_SPEC.md`).
  - `form`: menghasilkan `PLAYBOOK_FORM.md`, `playbook.form.yaml`, atau Web Form HTML mandiri (`docs/index.html`).
  - `init`: wizard interaktif (`@clack/prompts`) dan mode non-interaktif (`--config`, `--dry-run`, `--preset`, `--domains`, `--modules`, `--out`, `--spec-dir`, `--yes`, `--force-agents`).
  - `update` & `reconfigure`: kompilasi ulang deterministik dari `.guides.json` tanpa menyentuh `AGENTS.md` maupun `docs/spec/`.
  - `list` & `validate`: penelusuran katalog serta validasi ketat frontmatter, ID unik, `_core`, simetri `conflicts`, resolusi preset, dan anti-leakage guard.
- **Pemisahan Tegas SPEC vs GUIDE:**
  - `SPEC_CHECKLIST.md` auto-generated bebas modul `_core`, memuat tabel batas SPEC vs GUIDE, dan menempatkan `git` & `ops` murni sebagai pilihan konfigurasi tanpa file SPEC.
  - `AGENTS.md.tmpl` menghasilkan tabel routing berpasangan 1-to-1 antara `docs/spec/*_SPEC.md` dan `docs/guide/*_GUIDE.md`.
- **Katalog Lengkap Data Engineering (144 Modul + 4 Preset):**
  - **Ingestion (29 modul):** `_core`, 6 engine multi-select (`python-custom`, `dlt`, `sql-native-load`, `airbyte`, `cdc-engine`, `pyspark`), 3 topologi (`single-app`, `modular-monolith`, `isolated-extractors`), 2 cadence (`uniform-cadence`, `multi-cadence`), 5 jenis sumber, 5 pola tarik (termasuk `sliding-window-resync` & `streaming-webhook`), 2 landing zone, 3 schema drift, dan 2 bad-records policy.
  - **Warehouse & Transform (28 modul):** `_core`, 3 paradigma (`elt`, `etl`, `etlt-hybrid`), 3 layering (`medallion`, `staging-int-mart`, `two-layer-lite`), 4 modeling (`kimball-dimensional`, `obt-wide`, `kimball-plus-obt`, `data-vault`), 2 topologi, 6 storage engine (`postgres-dwh`, `duckdb`, `clickhouse`, `bigquery`, `snowflake`, `open-lakehouse`), 5 tool transformasi, 2 tenancy, dan 2 SCD.
  - **Serving Layer (23 modul):** `_core`, 3 topologi, 2 push cadence (`uniform-push`, `multi-cadence-push`), 2 DDL management, 2 retensi (`full-history`, `rolling-hot-window`), 5 target serving store, 4 tool push, dan 4 strategi sync.
  - **Consumption App & BI (12 modul):** `_core`, 2 jalur akses utama (`direct-db-view`, `data-api-openapi`), 2 model isolasi (`per-consumer-role`, `tenant-rls-isolated`), 4 target konsumen, dan 3 add-ons opsional.
  - **Orchestration (21 modul):** `_core`, 3 model eksekusi, 2 paradigma (`task-based-dag`, `asset-based`), 5 engine (`airflow`, `dagster`, `prefect`, `kestra`, `lightweight-scheduler`), 3 trigger, 2 parallelism, 2 SLA/alerting, dan 3 runtime topology.
  - **Bridges Lintas-Domain (11 modul):** `conventions/_core`, 3 Data Quality (`dq-light`, `dq-standard`, `dq-strict`), 3 PII Governance (`pii-none`, `pii-mask-at-transform`, `pii-strip-at-ingestion`), 2 Data Contract, dan 2 Data Lineage.
  - **Git & CI/CD (9 modul):** `_core`, branching, tim, versioning (`unified`/`scoped`), dan Data CI mode (`ci-static-unit`/`ci-ephemeral-slim`).
  - **Infra & Ops (11 modul):** `_core`, hosting topology, secret management, observability, dan cost guardrails (`cost-vps-resource`/`cost-cloud-finops`).
  - **4 Preset Awal:** `vps-clickhouse-pg-serving`, `duckdb-dbt-pg-lite`, `pg-all-in-one-mvp`, dan `bigquery-airflow-cloud`.
- **CI & Pengujian:** GitHub Actions workflow `.github/workflows/ci.yml` (`typecheck`, `test`, `validate`, `build`, `generate-forms`, `git diff --exit-code`) serta 14 test suite Vitest termasuk matriks kompatibilitas penuh 144 modul.
