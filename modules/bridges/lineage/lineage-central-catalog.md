---
id: bridges/lineage/lineage-central-catalog
domain: bridge
group: lineage
title: "Data Lineage: Central Catalog (OpenLineage / OpenMetadata / DataHub)"
description: Pengiriman lineage end-to-end otomatis (Ingestion -> DWH -> Serving -> Consumption) ke Data Catalog pusat berbasis OpenLineage beserta data owner dan klasifikasi sensitivitas.
order: 41
conflicts:
  - bridges/lineage/lineage-light
---

<!-- target: ingestion -->
## Data Lineage: Central Catalog (Ingestion)

Setiap job Ingestion wajib meng-emit event **OpenLineage** (`START`, `COMPLETE`, `FAIL`) ke endpoint catalog pusat (OpenMetadata / DataHub / Marquez) lengkap dengan namespace dataset yang konsisten.

### Aturan Central Catalog di Ingestion
- **Namespace Dataset Kanonis:** gunakan konvensi URI dataset OpenLineage standar (mis. `postgres://oltp-host:5432/app_db.public.orders` -> `s3://landing-bucket/raw/orders` atau `bigquery://project.raw.orders`) agar node hulu langsung tersambung ke node Warehouse.
- **Emit Facets Wajib:** sertakan `schema` facet, `outputStatistics` (`rowCount`, `size`), `dataQualityMetrics`, dan `runId` pada event `COMPLETE`.
- **Non-Blocking Emission:** kegagalan koneksi sementara ke endpoint OpenLineage tidak boleh menggagalkan penulisan data utama (tangani dengan timeout singkat + warning log + retry asinkron).

<!-- checklist -->
- [ ] Setiap job Ingestion meng-emit event OpenLineage dengan URI namespace dataset kanonis, schema facet, dan output statistics.
- [ ] Pengiriman event lineage memakai timeout singkat dan gagal secara non-blocking agar tidak menjatuhkan pipeline data inti.

<!-- target: warehouse -->
## Data Lineage: Central Catalog (Warehouse)

Warehouse mengirimkan column-level lineage, metadata owner, domain bisnis, dan tag klasifikasi sensitivitas ke Data Catalog pusat secara otomatis.

### Aturan Central Catalog di Warehouse
- **Column-Level Lineage & Manifest Ingestion:** gunakan integrasi resmi (`openlineage-dbt`, DataHub `dbt` ingestion, atau OpenMetadata connector) setelah setiap build produksi untuk mengirim `manifest.json` dan `run_results.json` beserta hasil uji DQ.
- **Metadata Governance Wajib di YAML Model:** setiap model Mart/Gold wajib mengisi properti `meta` standar:
  - `owner`: tim/role penanggung jawab data.
  - `domain`: domain bisnis.
  - `tier`: tingkat kekritisan (`tier_1`..`tier_3`).
  - `classification`: klasifikasi sensitivitas (`public`, `internal`, `confidential`, `pii_masked`).
- **Wajib `source()` & `ref()`:** dilarang menulis nama tabel hardcoded karena akan memutus rantai lineage di Data Catalog.

<!-- checklist -->
- [ ] Build produksi Warehouse mengirim `manifest.json`, `run_results.json`, dan column-level lineage ke Data Catalog pusat.
- [ ] Setiap model Mart/Gold melengkapi metadata `owner`, `domain`, `tier`, dan `classification` secara konsisten.

<!-- target: serving -->
## Data Lineage: Central Catalog (Serving)

Pusher Serving wajib memancarkan lineage penghubung antara tabel Mart DWH dan tabel Serving Store agar rantai lineage tidak terputus sebelum mencapai App/BI.

### Aturan Central Catalog di Serving
- **Emit Lineage DWH -> Serving:** setiap job push Serving meng-emit event OpenLineage dengan `inputs=[Mart DWH dataset URI]` dan `outputs=[Serving Store table URI]` menggunakan konvensi namespace yang identik dengan Warehouse dan Consumption.
- **Sinkronisasi Metadata Kesegaran & Kualitas:** kirim hasil rekonsiliasi (`dwh_count`, `serving_count`, `reconciliation_status`) sebagai Data Quality facet ke Data Catalog.

<!-- checklist -->
- [ ] Job push Serving meng-emit event OpenLineage yang menghubungkan dataset Mart DWH ke tabel Serving Store dengan URI kanonis.
- [ ] Hasil rekonsiliasi DWH <-> Serving dikirim ke Data Catalog sebagai status kualitas/kesegaran aset Serving.

<!-- target: consumption -->
## Data Lineage: Central Catalog (Consumption)

Menyambungkan aset ujung hilir (dashboard BI, chart, dan endpoint Data API) ke Data Catalog pusat untuk mendukung *impact analysis* sebelum perubahan skema.

### Aturan Central Catalog di Consumption
- **BI & API Metadata Connector:** aktifkan metadata extractor untuk BI Tools aktif (Metabase/Superset/Looker/Power BI/Tableau) serta daftarkan aset Data API (dari spesifikasi OpenAPI) ke Data Catalog dengan relasi upstream ke tabel/view Serving.
- **Impact Analysis Sebelum Perubahan Breaking:** sebelum mengubah skema Mart/Serving, AI/engineer wajib memeriksa daftar downstream dashboard & endpoint terdampak di Data Catalog dan mencantumkannya di PR.

<!-- checklist -->
- [ ] Metadata dashboard BI dan spesifikasi endpoint Data API tersinkron ke Data Catalog dengan tautan upstream ke aset Serving.
- [ ] Setiap perubahan skema hilir menyertakan hasil impact analysis downstream dari Data Catalog.

<!-- target: orchestration -->
## Data Lineage: Central Catalog (Orchestration)

Orchestrator bertindak sebagai koordinator utama `ParentRunFacet` OpenLineage sehingga seluruh run lintas-task dapat ditelusuri dalam satu graf eksekusi terpadu.

### Aturan Central Catalog di Orchestration
- **OpenLineage Provider / Plugin Aktif:** aktifkan listener OpenLineage bawaan orchestrator (`apache-airflow-providers-openlineage`, plugin Dagster/Prefect/Kestra OpenLineage) dengan konfigurasi `OPENLINEAGE_URL`, `OPENLINEAGE_NAMESPACE`, dan API key melalui Secret Manager.
- **Propagasi `ParentRunFacet`:** teruskan `OPENLINEAGE_PARENT_JOB_NAMESPACE`, `OPENLINEAGE_PARENT_JOB_NAME`, dan `OPENLINEAGE_PARENT_RUN_ID` ke setiap container/subprocess (extractor, `dbt`, pusher Serving) agar seluruh event terikat ke 1 root execution run.

<!-- checklist -->
- [ ] Listener OpenLineage aktif pada orchestrator dan dikonfigurasi lewat environment/Secret Manager tanpa kredensial hardcode.
- [ ] Orchestrator mempropagasi konteks `ParentRunFacet` ke setiap container/subprocess pipeline agar lineage lintas-domain terhubung utuh.
