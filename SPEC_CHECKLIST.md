<!-- data-playbook-spec-checklist | catalog v1.1.0 -->
<!-- Dihasilkan otomatis dari katalog data-playbook (168 modul, 159 opsi pilihan, 4 preset). -->

# Checklist Diskusi Spesifikasi Proyek Data Engineering (`data-playbook`)

Dokumen ini adalah **panduan wawancara dan ceklist diskusi awal (Tahap 1)** untuk AI coding agent dan pemilik proyek sebelum mengompilasi panduan teknis (`*_GUIDE.md`) dari `data-playbook`.

---

## Batas Tegas: Dokumen SPEC vs Dokumen `*_GUIDE.md` (WAJIB DIPATUHI AI)

| Tulis di `docs/spec/*.md` (**SPEC = APA & KENAPA**) | JANGAN Tulis di SPEC (Sudah Ada di `docs/guide/*_GUIDE.md`) |
|---|---|
| Tujuan bisnis, ruang lingkup MVP, rumus pasti KPI (`net_revenue`, dll.) | Aturan coding generik (anti `SELECT *`, anti `FLOAT`, CTE hygiene) |
| Daftar keputusan arsitektur & stack terpilih + **alasan bisnis/teknisnya** | Penjabaran ulang standar idempotency, retry, anti-OOM, atau Docker hygiene |
| Inventaris sumber konkret, daftar endpoint & jadwal spesifik tiap grup | Aturan cara menulis atomic swap, token lock, atau `catchup=False` |
| Daftar tabel Bronze/Silver/Gold/Serving, *grain*, definisi kolom, & field PII nyata | Checklist pengujian, Conventional Commits, atau aturan CI/CD umum |
| Daftar dashboard BI, endpoint Data API (OpenAPI), role/tenant, & SLA jam tayang | Standar isolasi jaringan, secret management, & backup generik |

## Instruksi untuk AI Coding Agent

1. **Diskusi bertahap, bukan membanjiri pertanyaan:** bahas satu domain atau satu kelompok keputusan per giliran. Tawarkan opsi konkret beserta trade-off singkatnya.
2. **Tandai status setiap keputusan** di dokumen SPEC:
   - **`[Putusan]`**: sudah disepakati dan dikunci.
   - **`[Usulan]`**: arah default sementara yang masih bisa diubah.
   - **`[Terbuka]`**: butuh data tambahan atau keputusan lanjutan sebelum eksekusi.
3. **Pola pasangan output Tahap 1 (`docs/spec/`):**
   - Induk lintas-domain: `docs/spec/PROJECT_SPEC.md`
   - `ingestion`: `docs/spec/INGESTION_SPEC.md` <-> `docs/guide/INGESTION_GUIDE.md`
   - `warehouse`: `docs/spec/WAREHOUSE_SPEC.md` <-> `docs/guide/WAREHOUSE_GUIDE.md`
   - `serving`: `docs/spec/SERVING_SPEC.md` <-> `docs/guide/SERVING_GUIDE.md`
   - `consumption`: `docs/spec/CONSUMPTION_SPEC.md` <-> `docs/guide/CONSUMPTION_GUIDE.md`
   - `orchestration`: `docs/spec/ORCHESTRATION_SPEC.md` <-> `docs/guide/ORCHESTRATION_GUIDE.md`
   - `observability`: `docs/spec/OBSERVABILITY_SPEC.md` <-> `docs/guide/OBSERVABILITY_GUIDE.md`
   - **`git` dan `ops` TIDAK memiliki file `GIT_SPEC.md` atau `OPS_SPEC.md`:** cukup pilih opsinya pada Bagian 8 & 9 lalu centang di `PLAYBOOK_FORM.md`.
4. **Hormati kompatibilitas antar-opsi:** perhatikan keterangan *(Syarat: ...)* dan *(Otomatis tambah: ...)* agar kombinasi stack valid.
5. **Jembatan ke Tahap 2 (Kompilasi Aturan `data-playbook`):** setelah seluruh keputusan kritis berstatus `[Putusan]`, petakan ID modul terpilih ke `PLAYBOOK_FORM.md`, pratinjau dengan `--dry-run`, lalu kompilasi `docs/guide/*_GUIDE.md`.

---

## 0. Konteks Proyek, Ruang Lingkup & Preset Awal (`docs/spec/PROJECT_SPEC.md`)

### A. Spesifikasi Bisnis & Ruang Lingkup Proyek
- [ ] **Tujuan & Masalah Data:** keputusan bisnis atau fitur aplikasi apa yang didukung pipeline ini, dan siapa stakeholder utamanya?
- [ ] **Ruang Lingkup MVP vs Fase Lanjut:** sumber, mart, dan dashboard/API mana yang wajib masuk rilis pertama, dan mana yang eksplisit ditunda?
- [ ] **Daftar KPI & Rumus Bisnis Eksplisit:** tuliskan definisi matematis metrik kunci (perlakuan refund, cancel, diskon, pajak, mata uang, zona waktu bisnis).
- [ ] **Garis Merah Bisnis (Red Lines):** batas toleransi selisih rekonsiliasi keuangan, isolasi multi-tenant, dan kepatuhan privasi/UU PDP.
- [ ] **Domain Panduan Aktif:** tentukan domain yang dipakai proyek ini (mendukung proyek parsial 1-8 domain):
  - `ingestion` (**Ingestion** -> `INGESTION_GUIDE.md`, pasangan `docs/spec/INGESTION_SPEC.md`): Penarikan data dari sumber ke raw/landing: engine, topologi, cadence, sumber, pola tarik, schema drift, & bad records.
  - `warehouse` (**Warehouse & Transform** -> `WAREHOUSE_GUIDE.md`, pasangan `docs/spec/WAREHOUSE_SPEC.md`): Arsitektur DWH (ETL/ELT, layering, modeling, topologi), storage engine, tool transformasi, tenancy, & SCD.
  - `serving` (**Serving Layer** -> `SERVING_GUIDE.md`, pasangan `docs/spec/SERVING_SPEC.md`): Topologi serving store, push cadence, DDL, retensi hot-window, target store, pusher, & strategi sync zero-downtime.
  - `consumption` (**Consumption (App & BI)** -> `CONSUMPTION_GUIDE.md`, pasangan `docs/spec/CONSUMPTION_SPEC.md`): Jalur akses ke Serving (Direct DB View vs Data API OpenAPI), isolasi role/RLS, target konsumen BI/App, & add-ons.
  - `orchestration` (**Orchestration** -> `ORCHESTRATION_GUIDE.md`, pasangan `docs/spec/ORCHESTRATION_SPEC.md`): Model eksekusi, DAG/Asset paradigm, engine orchestrator, trigger/sensor, parallelism/backfill, testing, & runtime.
  - `observability` (**Observability & Monitoring** -> `OBSERVABILITY_GUIDE.md`, pasangan `docs/spec/OBSERVABILITY_SPEC.md`): Instrumentasi run_id lintas tahap, telemetry/tracing, tabel audit ledger, sinyal data observability, & SLA/alerting.
  - `git` (**Git & CI/CD** -> `GIT_GUIDE.md`, tanpa file SPEC): Branching, skala tim/CODEOWNERS, strategi versioning, & mode Data CI (tanpa file SPEC).
  - `ops` (**Infra & Ops** -> `OPS_GUIDE.md`, tanpa file SPEC): Topologi hosting VPS/Cloud/K8s, manajemen secret, & guardrail biaya/storage (tanpa file SPEC).

### B. Cek Cepat Preset Siap Pakai (Opsional)
Jika profil proyek cocok dengan salah satu preset berikut, gunakan sebagai titik awal diskusi lalu sesuaikan seperlunya:

| Preset ID | Domain Aktif | Ringkasan Stack |
|---|---|---|
| `bigquery-airflow-cloud` | ingestion, warehouse, serving, consumption, orchestration, observability, git, ops | Stack Cloud Managed skala tim multi-role dengan Airbyte/dlt/CDC, BigQuery + dbt multi-tenant SCD2, Multi-Store Serving (Postgres + Direct BigQuery), Data API OpenAPI + Semantic Layer + RLS, Apache Airflow K8s, Testing Ketat, serta Observability & FinOps penuh |
| `duckdb-dbt-pg-lite` | ingestion, warehouse, serving, consumption, orchestration, observability, git, ops | Stack modern hemat resource di 1 VPS untuk solo/tim kecil dengan dlt modular multi-cadence, DuckDB + dbt OBT, PostgreSQL Serving via DuckDB ATTACH, Direct DB View, Kestra, dan Observability ringan |
| `pg-all-in-one-mvp` | ingestion, warehouse, serving, consumption, orchestration, observability, git, ops | Stack pragmatis 1 engine PostgreSQL untuk DWH dan schema serving pada 1 VPS dengan Python/SQL COPY single-app, dbt 2-layer Kimball, Direct DB View, Lightweight Scheduler, dan Observability ringan |
| `vps-clickhouse-pg-serving` | ingestion, warehouse, serving, consumption, orchestration, observability, git, ops | Stack self-hosted VPS multi-cadence dengan dlt/Python isolated extractors, ClickHouse DWH + dbt Medallion/Kimball+OBT, PostgreSQL Serving (multi-cadence push, rolling hot window), Data API OpenAPI + BI internal, Dagster asset-based, dan Observability penuh |

---

## 1. Domain `INGESTION` (`docs/spec/INGESTION_SPEC.md`)

*Lewati bagian ini jika domain `ingestion` tidak aktif.*

### A. Spesifikasi Proyek Konkret (Tulis ke `INGESTION_SPEC.md`)
- [ ] **Inventaris Sumber & Kelompok Endpoint:** daftar setiap sumber (DB/API/File/Stream/SaaS), kelompok endpoint/tabelnya, jadwal tarik per kelompok (cadence), kolom watermark/window, dan estimasi volume harian.
- [ ] **Karakteristik Auth, Rate-Limit & Quirks Sumber:** metode autentikasi (OAuth/API key/read-replica), masa berlaku token, batas rate-limit, kebutuhan parent-child detail fetch, serta anomali data sumber.
- [ ] **Pemetaan Target Pendaratan:** tabel/schema `raw` atau lokasi bucket/prefix landing untuk masing-masing sumber serta perlakuan data rusak per sumber.
- [ ] **Batasan Operasional Sumber:** jam maintenance sumber, ketersediaan read-replica, dan jeda finalisasi data (mis. settlement H+N hari).

### B. Keputusan Arsitektur & Stack `data-playbook` (Catat Pilihan + Alasan di SPEC)
- [ ] **Tool / Engine Ingestion** *(Pilih 0 atau lebih)*: Engine penarikan data (dapat memilih lebih dari satu untuk multi-engine).
  - `ingestion/engine/python-custom` (**Python Custom Extractor**): Pipeline ingestion berbasis skrip Python custom (httpx, psycopg/sqlalchemy, polars/pyarrow) dengan struktur bersih, typing ketat, dan streaming anti-OOM
  - `ingestion/engine/dlt` (**dlt (data load tool)**): Pipeline Extract-Load menggunakan library Python dlt dengan pengelolaan state/watermark, write disposition idempoten, dan kontrol skema eksplisit
  - `ingestion/engine/sql-native-load` (**SQL / CLI Native Load**): Transfer data bulk berkecepatan tinggi berbasis SQL/CLI native (COPY, bq load, DuckDB, Sling) dengan staging table, transaksi atomik, dan proteksi sumber
  - `ingestion/engine/airbyte` (**Airbyte**): Integrasi konektor Airbyte (Self-Hosted atau Cloud) dengan konfigurasi declaratif/IaC, sync mode idempoten, dan tata kelola operasional
  - `ingestion/engine/cdc-engine` (**CDC Engine (WAL / Binlog)**): Change Data Capture berbasis log transaksi database (Debezium, Postgres Logical Replication, PeerDB, Cloud CDC) beserta proteksi ketat WAL/replication slot
  - `ingestion/engine/pyspark` (**PySpark / Apache Spark**): Ingestion terdistribusi skala besar berbasis PySpark dengan explicit schema, partisi JDBC/file terukur, anti-collect, dan tuning resource cluster
- [ ] **Arsitektur / Topologi Ingestion** *(Pilih 1)*: Bentuk aplikasi & isolasi runtime penarikan data.
  - `ingestion/topology/single-app` (**Single App / Monolith Runner**): Satu aplikasi & satu container runner yang mengeksekusi seluruh sumber ingestion dalam alur seragam untuk proyek ringan atau MVP
  - `ingestion/topology/modular-monolith` (**Modular Monolith (Plugin App)**): Satu image/aplikasi ingestion dengan isolasi ketat per modul sumber, kontrak seragam, larangan cross-import, dan CLI dispatch per resource group
  - `ingestion/topology/isolated-extractors` (**Isolated Per-Source / Per-Group Extractors**): Micro-app & container terpisah per sumber atau kelompok jadwal dengan Dockerfile, dependency, dan resource limit independen yang dikoordinasi 1 Orchestrator
- [ ] **Model Jadwal Penarikan (Cadence)** *(Pilih 1)*: Jadwal seragam seluruh sumber atau berbeda per kelompok endpoint/modul.
  - `ingestion/cadence/uniform-cadence` (**Uniform Cadence (Jadwal Seragam)**): Seluruh sumber dan entitas ingestion ditarik pada satu ritme jadwal seragam dengan urutan deterministik dan satu batas SLA
  - `ingestion/cadence/multi-cadence` (**Multi-Cadence (Jadwal per Modul / Endpoint Group)**): Jadwal, watermark, dan isolasi kegagalan independen per kelompok endpoint (termasuk dalam satu sumber) dengan shared auth lock dan shared rate-limit pool *(Syarat: Topologi Ingestion Modular atau Isolated Extractors)*
- [ ] **Jenis Sumber Data** *(Pilih 0 atau lebih)*: Klasifikasi sumber data yang ditarik (bisa campuran dalam satu proyek).
  - `ingestion/sources/oltp-db` (**Database OLTP (PostgreSQL, MySQL, SQL Server, Oracle, MongoDB)**): Aturan penarikan aman dari database operasional/OLTP dengan read-replica, keyset pagination, proteksi transaksi panjang, dan handling delete
  - `ingestion/sources/rest-graphql-api` (**REST / GraphQL API**): Standar penarikan API eksternal termasuk cursor pagination, autentikasi aman, rate-limit, serta pola parent-child / detail fan-out yang tahan kegagalan
  - `ingestion/sources/file-object-storage` (**File & Object Storage (CSV, Excel, JSON/NDJSON, Parquet)**): Penarikan berkas dari S3/GCS/MinIO, SFTP, atau direktori lokal dengan file manifest/checksum anti-duplikat, streaming parsing, dan proteksi tipe data
  - `ingestion/sources/event-stream` (**Event & Message Stream (Kafka, Redpanda, RabbitMQ, Pub/Sub)**): Konsumsi event stream ke raw/landing secara at-least-once yang idempoten dengan commit offset manual setelah tulis sukses, micro-batching, dan DLQ
  - `ingestion/sources/spreadsheet-saas` (**Spreadsheet & SaaS (Google Sheets, Airtable, ERP/CRM)**): Penarikan data manual/semi-terstruktur dari spreadsheet dan SaaS dengan kontrak header ketat, normalisasi tipe defensif, dan proteksi terhadap edit manusia
- [ ] **Pola Penarikan Data** *(Pilih 0 atau lebih)*: Strategi tarik data per resource/endpoint group.
  - `ingestion/pattern/full-refresh` (**Full Refresh / Snapshot**): Pola tarik penuh atau snapshot periodik dengan atomic swap, pengaman anti-empty-overwrite, dan batas kelayakan volume
  - `ingestion/pattern/incremental-batch` (**Incremental Batch (Watermark / Cursor / Partition)**): Penarikan bertahap berbasis watermark timestamp, cursor ID, atau partisi tanggal dengan safety overlap, inklusivitas batas waktu, dan dukungan backfill aman
  - `ingestion/pattern/sliding-window-resync` (**Sliding-Window / Delayed Re-sync (H-N Hari)**): Pola tarik ulang mundur H-N hari untuk data yang lambat final (settlement, finance, rekonsiliasi, atribusi iklan) secara idempoten tanpa duplikasi
  - `ingestion/pattern/cdc` (**CDC (Change Data Capture)**): Pola penarikan event perubahan baris (INSERT/UPDATE/DELETE) dari log transaksi dengan pengurutan deterministik, penanganan delete/tombstone, dan rekonsiliasi berkala *(Syarat: Engine Ingestion Berkemampuan CDC (CDC Engine / Airbyte))*
  - `ingestion/pattern/streaming-webhook` (**Streaming / Webhook + Batch Reconciliation**): Penerimaan event real-time & webhook eksternal dengan verifikasi signature, fast-ack, idempotency key, dan batch reconciliation periodik untuk menjamin kelengkapan data
- [ ] **Zona Pendaratan (Landing Zone)** *(Pilih 1)*: Langsung ke tabel raw DWH atau melalui Object Storage immutable.
  - `ingestion/landing/direct-dwh-raw` (**Direct DWH Raw Schema**): Pendaratan data langsung ke schema raw.* di dalam DWH dengan isolasi hak akses, staging sementara, dan bulk load terukur tanpa object storage terpisah
  - `ingestion/landing/object-storage-landing` (**Object Storage Landing Zone (S3 / GCS / MinIO)**): Pendaratan data sebagai file immutable (Parquet/NDJSON) berpartisi Hive di Object Storage sebelum dimuat atau dibaca oleh DWH/Lakehouse
- [ ] **Kebijakan Perubahan Skema (Schema Drift)** *(Pilih 1)*: Sikap pipeline saat skema sumber berubah.
  - `ingestion/schema-drift/strict-fail-fast` (**Strict Fail-Fast Schema Policy**): Kebijakan skema ketat yang langsung menggagalkan job dan memicu alert ketika kolom berubah tipe, bertambah tak terduga, atau hilang
  - `ingestion/schema-drift/auto-evolve` (**Auto-Evolve Schema Policy**): Kebijakan evolusi skema otomatis yang menambahkan kolom baru dengan warning dan mengisi NULL pada kolom hilang, namun tetap memblokir perubahan tipe breaking
  - `ingestion/schema-drift/raw-json-envelope` (**Raw JSON Envelope (Schema-on-Read)**): Penyimpanan payload sumber mentah utuh di dalam kolom JSON/JSONB/VARIANT disertai metadata kunci dan audit, lalu di-parse dan divalidasi di DWH
- [ ] **Penanganan Data Rusak (Bad Records)** *(Pilih 1)*: Batalkan seluruh batch atau alihkan baris cacat ke quarantine/DLQ.
  - `ingestion/bad-records/fail-all` (**Fail-All (Zero Partial Corrupt Data)**): Kebijakan ketat di mana satu baris cacat membatalkan seluruh batch secara atomik untuk menjamin integritas penuh pada data transaksi atau keuangan
  - `ingestion/bad-records/quarantine-dlq` (**Quarantine / Dead-Letter Queue (DLQ)**): Pemisahan baris cacat ke tabel atau folder _quarantine beserta alasan error sambil tetap memuat baris valid, dilengkapi batas ambang kegagalan dan alur replay
- [ ] **Level Testing Ingestion (Pre-Deploy Dev & CI)** *(Pilih 1)*: Kedalaman unit test, mock HTTP, integration test Docker lokal, dan uji idempotency/backfill.
  - `ingestion/testing/light` (**Testing Ingestion Ringan (MVP)**): Unit test pre-deploy ringan untuk parser, validasi field kunci, dan pemetaan payload memakai fixture sintetis bebas PII.
  - `ingestion/testing/standard` (**Testing Ingestion Standar (Produksi)**): Unit test pagination/retry 429/token lock dengan mock HTTP ditambah integration test loader terhadap Docker DB atau Object Storage lokal.
  - `ingestion/testing/strict` (**Testing Ingestion Ketat (Production Critical)**): Cakupan penuh testing standar ditambah uji idempotency & backfill otomatis (re-run 2x nol duplikat), uji quarantine bad-records, dan contract schema test.

---

## 2. Domain `WAREHOUSE & TRANSFORM` (`docs/spec/WAREHOUSE_SPEC.md`)

*Lewati bagian ini jika domain `warehouse` tidak aktif.*

### A. Spesifikasi Proyek Konkret (Tulis ke `WAREHOUSE_SPEC.md`)
- [ ] **Inventaris Model & Tabel per Layer:** daftar tabel per layer (Bronze/Silver/Gold atau Staging/Int/Mart), *grain* tiap tabel (1 baris = apa), primary/surrogate key, dan kolom partisi/cluster.
- [ ] **Logika Bisnis & Rumus Transformasi:** aturan filter status transaksi, refund/void, mata uang, konversi zona waktu bisnis, serta dimensi apa saja yang butuh riwayat SCD Type 2.
- [ ] **Seed & Referensi Bisnis:** daftar tabel lookup/mapping kategori, status, channel, atau kalender fiskal.
- [ ] **Aturan Multi-Tenant & Edge Case (jika relevan):** kolom `tenant_id`, penanganan late-arriving data, dan deduplikasi sumber.

### B. Keputusan Arsitektur & Stack `data-playbook` (Catat Pilihan + Alasan di SPEC)
- [ ] **Paradigma Alur Transformasi** *(Pilih 1)*: Urutan Extract-Load-Transform (ELT push-down, ETL eksternal, atau Hybrid EtLT).
  - `warehouse/paradigm/elt` (**ELT (Extract-Load-Transform Push-Down)**): Transformasi utama dijalankan push-down di dalam DWH menggunakan SQL deklaratif setelah raw data mendarat utuh *(Syarat: Tool Transformasi SQL Push-Down (dbt / SQLMesh / Pure SQL / PySpark))*
  - `warehouse/paradigm/etl` (**ETL (External Compute Transform)**): Transformasi dijalankan di compute eksternal (Python DataFrame / PySpark) sebelum hasil matang dimuat ke DWH *(Syarat: Tool Transformasi External Compute (Python DataFrame / PySpark))*
  - `warehouse/paradigm/etlt-hybrid` (**EtLT Hybrid (Pre-Processing Ringan + ELT Push-Down)**): Pre-processing teknis ringan sebelum landing (parsing/Parquet/masking PII) diikuti ELT bisnis push-down di dalam DWH
- [ ] **Arsitektur Layering Data** *(Pilih 1)*: Lapisan pematangan data di dalam DWH/Lakehouse.
  - `warehouse/layering/medallion` (**Medallion Architecture (Bronze -> Silver -> Gold)**): Pemisahan data tiga lapis (Bronze raw immutable, Silver bersih & conformed, Gold business marts/KPI)
  - `warehouse/layering/staging-int-mart` (**Staging -> Intermediate -> Mart**): Pola 3 lapis analitik (Staging 1:1 per source, Intermediate untuk join & logika bisnis, Mart final siap konsumsi)
  - `warehouse/layering/two-layer-lite` (**Two-Layer Lite (Raw -> Mart)**): Arsitektur 2 lapis ringkas (Raw langsung ke Mart) khusus proyek kecil/MVP dengan kompleksitas rendah
- [ ] **Paradigma Data Modeling** *(Pilih 1)*: Bentuk tabel analitik inti dan mart.
  - `warehouse/modeling/kimball-dimensional` (**Kimball Dimensional Modeling (Star Schema)**): Pemodelan Star Schema dengan tabel fact_* dan dim_* berbasis conformed dimensions, surrogate key, dan grain eksplisit
  - `warehouse/modeling/obt-wide` (**One Big Table (OBT / Wide Denormalized)**): Tabel lebar denormalisasi siap baca untuk engine columnar/OLAP dan BI tanpa join runtime yang mahal
  - `warehouse/modeling/kimball-plus-obt` (**Hybrid Kimball Core + OBT Marts**): Star Schema (fact/dim) di lapisan Core/Silver sebagai single source of truth, lalu OBT/agregasi di Mart/Gold untuk Serving dan BI
  - `warehouse/modeling/data-vault` (**Data Vault 2.0 (Hub, Link, Satellite -> Information Mart)**): Pemodelan Data Vault 2.0 untuk auditabilitas penuh, banyak sumber paralel, dan evolusi skema independen menuju Information Mart
- [ ] **Topologi Proyek DWH** *(Pilih 1)*: Struktur monolitik per layer atau modular per domain bisnis.
  - `warehouse/topology/single-warehouse` (**Single Warehouse (Monolithic by Layer)**): Satu proyek dan struktur schema DWH terorganisasi berdasarkan layer saja untuk tim kecil hingga menengah
  - `warehouse/topology/domain-modular` (**Domain-Modular Warehouse**): Organisasi DWH modular per domain bisnis dengan conformed dimensions bersama, batas kontrak tegas, dan larangan circular dependency
- [ ] **Engine Storage DWH / Lakehouse** *(Pilih 1)*: Engine penyimpanan dan komputasi analitik utama.
  - `warehouse/engine/postgres-dwh` (**PostgreSQL (Self-Hosted DWH)**): PostgreSQL sebagai engine DWH dengan declarative partitioning, BRIN/B-Tree index, bulk COPY, serta maintenance VACUUM dan backup
  - `warehouse/engine/duckdb` (**DuckDB (Embedded / Self-Hosted / MotherDuck)**): Engine OLAP columnar embedded/serverless di atas Parquet/Object Storage dengan disiplin single-writer, memory limit, dan backup file/Parquet
  - `warehouse/engine/clickhouse` (**ClickHouse (Self-Hosted VPS / Cloud)**): Engine OLAP columnar ClickHouse dengan desain MergeTree/ORDER BY key, batch insert besar, anti-mutation, serta backup dan manajemen part/disk
  - `warehouse/engine/bigquery` (**Google BigQuery (Cloud Serverless)**): Cloud DWH serverless BigQuery dengan wajib partition filter, clustering, anti SELECT *, maximum_bytes_billed, serta snapshot dan lifecycle ops
  - `warehouse/engine/snowflake` (**Snowflake (Cloud Data Platform)**): Cloud DWH Snowflake dengan isolasi virtual warehouse, auto-suspend, clustering terukur, Zero-Copy Cloning, Time Travel, dan FinOps ops
  - `warehouse/engine/open-lakehouse` (**Open Lakehouse (Apache Iceberg / Delta Lake)**): Storage tabel terbuka di atas Object Storage (S3/GCS/MinIO) dengan ACID, schema evolution, compaction, snapshot expiration, dan catalog governance *(Otomatis tambah: `ingestion/landing/object-storage-landing`)*
- [ ] **Tool / Engine Transformasi** *(Pilih 0 atau lebih)*: Tool penulisan transformasi (dapat dikombinasikan, mis. dbt + Python).
  - `warehouse/transform/dbt` (**dbt (Core / Cloud)**): Framework transformasi SQL modular dbt dengan ref/source lineage, incremental safety, schema YAML & tests, serta disiplin CI/CD Git
  - `warehouse/transform/sqlmesh` (**SQLMesh**): Framework transformasi SQL berbasis Virtual Data Environments, state-aware incremental intervals, audits, dan CI/CD plan-apply
  - `warehouse/transform/pure-sql` (**Pure SQL Scripts / Migration-Managed SQL**): Transformasi SQL murni berversi tanpa framework tambahan dengan template parameter aman, eksekusi atomik, dan runner terstruktur
  - `warehouse/transform/python-dataframe` (**Python DataFrame (Polars / DuckDB-Python / Pandas)**): Transformasi data menggunakan Python DataFrame (Polars, DuckDB-Python, atau Pandas) dengan disiplin lazy/streaming, tipe eksak, anti-loop, dan unit test
  - `warehouse/transform/pyspark` (**PySpark / Spark SQL**): Transformasi terdistribusi dengan PySpark/Spark SQL yang mengutamakan built-in functions, anti-skew/anti-collect, explicit schema, dan idempotent partition write
- [ ] **Model Tenancy DWH** *(Pilih 1)*: Single-tenant internal atau multi-tenant dengan isolasi tenant_id.
  - `warehouse/tenancy/single-tenant` (**Single-Tenant Warehouse**): DWH internal satu organisasi/perusahaan tanpa kompleksitas isolasi tenant_id lintas-klien
  - `warehouse/tenancy/multi-tenant` (**Multi-Tenant Warehouse**): Isolasi data multi-klien/organisasi dalam satu DWH berbasis tenant_id wajib yang disinkronkan hingga Serving dan Consumption
- [ ] **Pola Historis Dimensi (SCD)** *(Pilih 1)*: Overwrite terbaru (SCD Type 1) atau simpan riwayat perubahan (SCD Type 2).
  - `warehouse/scd/scd-type-1` (**SCD Type 1 (Overwrite Current State)**): Dimensi hanya menyimpan atribut kondisi terbaru tanpa melacak riwayat perubahan nilai lama
  - `warehouse/scd/scd-type-2` (**SCD Type 2 (Full Change History)**): Dimensi menyimpan seluruh riwayat perubahan atribut dengan valid_from, valid_to, is_current, dan surrogate key per versi
- [ ] **Level Testing Warehouse (Pre-Deploy Dev & CI)** *(Pilih 1)*: Kedalaman SQL unit test, uji kesetaraan incremental vs full-refresh, isolasi tenant, dan regression mart.
  - `warehouse/testing/light` (**Testing Warehouse Ringan (MVP)**): Validasi sintaks/compile SQL (dbt parse atau SQL dry-run) dan pengujian logika kalkulasi bisnis paling kritis sebelum deploy.
  - `warehouse/testing/standard` (**Testing Warehouse Standar (Produksi)**): SQL unit test pre-deploy (dbt unit test, SQLMesh, atau DuckDB lokal) untuk rumus bisnis, edge case NULL/timezone/refund, dan dimensi SCD.
  - `warehouse/testing/strict` (**Testing Warehouse Ketat (Production Critical)**): Cakupan penuh testing standar ditambah uji kesetaraan incremental vs full-refresh, uji isolasi tenant, dan regression snapshot mart di CI.

---

## 3. Domain `SERVING LAYER` (`docs/spec/SERVING_SPEC.md`)

*Lewati bagian ini jika domain `serving` tidak aktif.*

### A. Spesifikasi Proyek Konkret (Tulis ke `SERVING_SPEC.md`)
- [ ] **Inventaris Tabel Serving & Consistency Group:** daftar tabel/view yang di-push dari DWH ke Serving Store, pengelompokan tabel yang harus sinkron bersama, strategi sync per tabel, serta jadwal push tiap grup.
- [ ] **Pola Query Konsumen & Kebutuhan Index:** filter, sort, dan agregasi yang paling sering dijalankan App/BI serta target latency query.
- [ ] **Retensi Hot-Window per Tabel:** tabel mana yang menyimpan histori penuh dan tabel mana yang dibatasi rolling window (mis. 90 hari / 12 bulan).
- [ ] **Metrik Rekonsiliasi DWH <-> Serving:** kolom agregat kunci (mis. jumlah baris & sum nominal) beserta toleransi selisihnya per tabel.

### B. Keputusan Arsitektur & Stack `data-playbook` (Catat Pilihan + Alasan di SPEC)
- [ ] **Topologi Serving Layer** *(Pilih 1)*: Serving DB terpisah, schema pada engine DWH yang sama, atau multi-store.
  - `serving/topology/dedicated-serving-db` (**Dedicated Serving Database**): Database Serving terpisah dari DWH untuk isolasi beban baca konsumen App/BI terhadap beban transformasi analitik berat.
  - `serving/topology/same-engine-serving-schema` (**Same-Engine Serving Schema**): Schema khusus serving atau Materialized View di dalam engine DWH yang sama dengan isolasi role, resource, dan akses konsumen ketat.
  - `serving/topology/multi-store-serving` (**Multi-Store (Polyglot) Serving**): Distribusi hasil mart DWH ke lebih dari satu jenis Serving Store (misalnya PostgreSQL, ClickHouse, Redis, atau Object Storage) secara konsisten dan terisolasi.
- [ ] **Model Jadwal Push Serving** *(Pilih 1)*: Gelombang push seragam atau multi-cadence per kelompok tabel/mart.
  - `serving/cadence/uniform-push` (**Uniform Push Cadence**): Seluruh tabel mart di Serving disinkronkan dalam satu gelombang seragam setelah seluruh pipeline DWH selesai dan lulus Quality Gate.
  - `serving/cadence/multi-cadence-push` (**Multi-Cadence Push per Consistency Group**): Jadwal push Serving dibedakan per kelompok tabel/mart berdasarkan SLA freshness dengan consistency group dan state push terisolasi.
- [ ] **Pengelolaan DDL & Skema Serving** *(Pilih 1)*: Migrasi SQL berversi atau deklaratif dikelola loader.
  - `serving/ddl/migration-managed` (**Migration-Managed Serving DDL**): Skema tabel, constraint, view kontrak, dan index Serving dikelola lewat file migrasi SQL berversi (goose, dbmate, Alembic, atau Flyway) di repositori Git.
  - `serving/ddl/loader-managed` (**Loader-Managed Serving DDL**): Skrip/tool pusher membuat dan menyelaraskan struktur tabel fisik Serving secara deklaratif dari skema mart DWH dengan pagar pengaman kontrak kolom.
- [ ] **Kebijakan Retensi Serving** *(Pilih 1)*: Simpan histori penuh atau jendela data panas (rolling hot window).
  - `serving/retention/full-history` (**Full-History Serving Retention**): Seluruh rentang histori dari mart DWH dipertahankan di Serving Layer dengan strategi partisi, indexing, dan kontrol pertumbuhan storage.
  - `serving/retention/rolling-hot-window` (**Rolling Hot-Window Retention**): Serving hanya menyimpan jendela data panas (misalnya 90 hari atau 12-24 bulan terakhir) dengan pembersihan partisi kadaluarsa otomatis, sementara histori penuh tetap di DWH.
- [ ] **Target Serving Store** *(Pilih 0 atau lebih)*: Penyimpanan baca untuk App dan BI (multi-select untuk polyglot serving).
  - `serving/store/postgres-serving` (**PostgreSQL Serving Store**): Standar skema, indexing, bulk COPY, partitioning, MV CONCURRENTLY, connection pooling, dan operasional PostgreSQL sebagai Serving Store.
  - `serving/store/clickhouse-serving` (**ClickHouse Serving Store**): Standar engine MergeTree/AggregatingMergeTree, ORDER BY key, atomic EXCHANGE TABLES, proteksi mutasi, dan operasional ClickHouse sebagai Serving Store analitik sub-detik.
  - `serving/store/redis-valkey` (**Redis / Valkey Serving Store**): Standar key-value serving sub-milidetik (lookup, leaderboard, online feature store) dengan namespacing key, TTL wajib, pipelining, atomic pointer swap, dan proteksi operasional.
  - `serving/store/direct-dwh-serving` (**Direct DWH Serving**): Menyajikan mart DWH langsung ke konsumen BI/Analytics melalui curated views/marts pada BigQuery, Snowflake, DuckDB, atau Open Lakehouse dengan guardrail biaya dan performa.
  - `serving/store/file-object-export` (**File / Object Storage Export Serving**): Menyajikan dataset matang dalam format Parquet, CSV, atau NDJSON terpartisi ke Object Storage (S3/GCS/MinIO) dengan publikasi atomik dan manifest integritas.
- [ ] **Tool / Engine Push (DWH -> Serving)** *(Pilih 0 atau lebih)*: Mekanisme transfer data matang dari DWH ke Serving Store.
  - `serving/pusher/python-custom-loader` (**Python Custom Serving Loader**): Skrip/service pusher Python (psycopg COPY, Polars, DuckDB, atau redis-py) yang terstruktur, streaming anti-OOM, idempoten, dengan rekonsiliasi otomatis dan structured logging.
  - `serving/pusher/sling-bulk-cli` (**Sling / Bulk CLI Pusher**): Transfer bulk berkecepatan tinggi DWH ke Serving menggunakan Sling atau bulk CLI deklaratif dengan replication YAML terversi, mode aman, dan post-hook rekonsiliasi.
  - `serving/pusher/engine-native-bridge` (**Engine-Native Bridge / Export-Import**): Transfer langsung memanfaatkan jembatan bawaan engine (DuckDB ATTACH postgres, ClickHouse PostgreSQL engine, BigQuery Export ke COPY, atau SQL internal same-engine) dengan kontrol transaksi dan memori.
  - `serving/pusher/reverse-etl-tool` (**Reverse ETL Tool (Census / Hightouch / Airbyte)**): Sinkronisasi terkelola dari mart DWH ke SaaS operasional (CRM, Marketing, Support, Webhook) menggunakan platform Reverse ETL dengan model kontrak, diff sync, dan trigger orkestrator.
- [ ] **Strategi Push / Sinkronisasi** *(Pilih 0 atau lebih)*: Pola pembaruan tabel serving secara zero-downtime dan idempoten.
  - `serving/sync/atomic-full-swap` (**Atomic Full Swap (Blue-Green)**): Strategi sinkronisasi zero-downtime dengan memuat seluruh snapshot baru ke tabel staging (*_next), membangun index, rekonsiliasi, lalu melakukan RENAME/VIEW swap atomik sambil menyimpan *_prev 1 siklus.
  - `serving/sync/incremental-upsert` (**Incremental Upsert / Merge**): Sinkronisasi inkremental melalui tabel staging sementara lalu MERGE / ON CONFLICT ber-batch kecil dengan propagasi delete (tombstone) dan penanganan late-arriving data.
  - `serving/sync/partition-replace` (**Partition Replace / Sliding-Window Swap**): Pembaruan tabel fakta besar dengan membangun ulang partisi staging untuk rentang tanggal tertentu (misalnya H-7 hingga hari ini) lalu menukar partisi secara atomik.
  - `serving/sync/reverse-etl-push` (**Reverse ETL / Operational API Push**): Mendorong hasil mart DWH ke endpoint REST API, Webhook, atau sistem operasional eksternal dengan idempotency key, rate-limit control, diff detection, dan DLQ baris gagal.
- [ ] **Level Testing Serving (Pre-Deploy Dev & CI)** *(Pilih 1)*: Kedalaman uji loader, atomic swap/merge lokal, rollback *_prev, ghost records, dan anti-lock.
  - `serving/testing/light` (**Testing Serving Ringan (MVP)**): Pengujian dasar bulk loader, tipe kolom target, dan verifikasi jumlah baris pada database Serving lokal.
  - `serving/testing/standard` (**Testing Serving Standar (Produksi)**): Integration test loader terhadap Postgres/Serving DB container lokal mencakup atomic swap atau staging-merge dan uji rekonsiliasi count & sum.
  - `serving/testing/strict` (**Testing Serving Ketat (Production Critical)**): Cakupan penuh testing standar ditambah uji rollback *_prev, uji delete propagation / ghost records, dan uji consistency group anti-lock saat query baca aktif.

---

## 4. Domain `CONSUMPTION (APP & BI)` (`docs/spec/CONSUMPTION_SPEC.md`)

*Lewati bagian ini jika domain `consumption` tidak aktif.*

### A. Spesifikasi Proyek Konkret (Tulis ke `CONSUMPTION_SPEC.md`)
- [ ] **Inventaris Konsumen & Role Akses:** daftar BI Tools, aplikasi web/mobile, atau tim analyst yang membaca Serving beserta batas schema/view/endpoint dan quota/timeout masing-masing.
- [ ] **Daftar Dashboard BI & Jadwal Refresh:** nama dashboard, audiens bisnis, metrik utama, mode query (DirectQuery vs Extract), dan penyelarasan jam refresh dengan push Serving.
- [ ] **Daftar Endpoint Data API / View Kontrak:** path/nama view, parameter filter, jenis pagination, SLA latency, dan kebutuhan isolasi `tenant_id`.

### B. Keputusan Arsitektur & Stack `data-playbook` (Catat Pilihan + Alasan di SPEC)
- [ ] **Jalur Akses Utama ke Serving** *(Pilih 0 atau lebih)*: Direct Read-Only View dan/atau Backend Data API (OpenAPI) agar DB tidak terekspos.
  - `consumption/access/direct-db-view` (**Direct Read-Only DB View Access**): Akses langsung read-only ke Serving DB melalui curated schema/view (serving.*/bi.*) dengan dedicated role, batas timeout/koneksi, dan isolasi jaringan privat.
  - `consumption/access/data-api-openapi` (**Backend Data API (OpenAPI Contract-First)**): Layanan Backend Data API (Go/FastAPI/Node) berbasis kontrak OpenAPI agar Serving DB tidak pernah terekspos langsung ke klien, lengkap dengan auth, validasi, pagination, rate-limit, CI contract check, dan reverse proxy.
- [ ] **Model Isolasi Akses Konsumen** *(Pilih 1)*: Pemisahan role/quota per konsumen atau isolasi baris multi-tenant (RLS/JWT).
  - `consumption/isolation/per-consumer-role` (**Isolasi Akses Per-Consumer Role**): Pemisahan kredensial, hak SELECT, statement_timeout, dan batas koneksi per kelas konsumen (app_reader, bi_reader, analyst_reader) sesuai prinsip least-privilege.
  - `consumption/isolation/tenant-rls-isolated` (**Isolasi Akses Multi-Tenant (RLS & Signed Context)**): Isolasi baris ketat berbasis tenant_id menggunakan PostgreSQL Row-Level Security (RLS) dan/atau signed tenant context (JWT) di Data API untuk proyek multi-tenant.
- [ ] **Target Konsumen (App & BI)** *(Pilih 0 atau lebih)*: Konsumen yang terhubung ke Serving Layer.
  - `consumption/targets/bi-self-hosted` (**BI Tools Self-Hosted (Metabase / Superset / Grafana)**): Standar integrasi, performa query, caching, manajemen definisi dashboard, dan operasional keamanan untuk BI Tools self-hosted di jaringan privat.
  - `consumption/targets/bi-cloud-enterprise` (**BI Tools Cloud / Enterprise (Looker Studio / Power BI / Tableau)**): Standar integrasi BI Cloud/Enterprise mencakup penyelarasan jadwal refresh/extract dengan jadwal push Serving, konektivitas aman (gateway/private link/service account), dan optimasi biaya query.
  - `consumption/targets/web-mobile-app` (**Web & Mobile Application Consumer**): Standar konsumsi data Serving oleh aplikasi Web/Mobile mencakup budget latensi, pagination, degradasi elegan saat data stale/maintenance, konsistensi format uang/waktu, dan perlindungan trafik tinggi.
  - `consumption/targets/adhoc-analyst` (**Ad-Hoc Analyst & Data Science Consumer**): Standar akses eksplorasi analis/data scientist dengan isolasi ketat (analyst_reader), guardrail memori/timeout/biaya, larangan akses PII mentah, dan alur promosi query berulang ke mart DWH.
- [ ] **Pelengkap Consumption (Opsional)** *(Pilih 0 atau lebih)*: Semantic layer, embedded analytics, atau scheduled file export.
  - `consumption/addons/semantic-metric-layer` (**Semantic & Metric Layer**): Lapisan definisi metrik tunggal (Cube, dbt Semantic Layer, atau Metric Catalog terversi) di atas Serving/DWH untuk mencegah metric drift lintas BI Tools, Data API, dan analis.
  - `consumption/addons/embedded-analytics` (**Embedded Analytics (Dashboard & Chart Tertanam)**): Standar keamanan, signed token/JWT berumur pendek, locked tenant filter server-side, isolasi performa, dan proteksi iframe/SDK untuk dashboard analitik yang tertanam di aplikasi web.
  - `consumption/addons/file-feed-export` (**Scheduled & On-Demand File Feed Export**): Standar pengiriman dan unduhan data massal dalam format CSV, Excel, atau Parquet via presigned URL berdurasi singkat, SFTP, atau asynchronous export job yang aman anti-OOM dan anti-CSV injection.
- [ ] **Level Testing Consumption (Pre-Deploy Dev & CI)** *(Pilih 1)*: Kedalaman uji kontrak view/OpenAPI, uji negatif hak akses/RLS, dan EXPLAIN ANALYZE jalur panas.
  - `consumption/testing/light` (**Testing Consumption Ringan (MVP)**): Smoke test terhadap curated view kontrak atau endpoint Data API utama untuk memastikan skema dan respons dasar valid.
  - `consumption/testing/standard` (**Testing Consumption Standar (Produksi)**): Uji kontrak view/OpenAPI (filter, pagination, auth, error handling) ditambah uji negatif hak akses role read-only (bi_reader/app_reader).
  - `consumption/testing/strict` (**Testing Consumption Ketat (Production Critical)**): Cakupan penuh testing standar ditambah uji negatif isolasi RLS multi-tenant, verifikasi EXPLAIN ANALYZE jalur panas Serving, dan backward-compatibility test.

---

## 5. Domain `ORCHESTRATION` (`docs/spec/ORCHESTRATION_SPEC.md`)

*Lewati bagian ini jika domain `orchestration` tidak aktif.*

### A. Spesifikasi Proyek Konkret (Tulis ke `ORCHESTRATION_SPEC.md`)
- [ ] **Inventaris DAG / Asset Group & Jadwal:** daftar pipeline konkret, jadwal cron/event trigger, upstream dependency, dan alokasi concurrency pool per sumber.
- [ ] **Skenario Backfill Proyek:** rentang tanggal backfill yang paling sering dibutuhkan, batas paralelisme aman, dan estimasi dampaknya ke sumber/DWH.
- [ ] *(Catatan: matriks SLA, ambang anomali, dan kanal alerting didefinisikan satu pintu di `OBSERVABILITY_SPEC.md`.)*

### B. Keputusan Arsitektur & Stack `data-playbook` (Catat Pilihan + Alasan di SPEC)
- [ ] **Model Eksekusi Orchestrator** *(Pilih 1)*: Compute di worker orchestrator, thin orchestrator + container, atau hybrid push-down.
  - `orchestration/execution/in-process-worker` (**In-Process Worker Execution**): Eksekusi task compute ringan langsung di dalam proses worker orchestrator untuk stack sederhana/MVP dengan isolasi memori dan disiplin dependency.
  - `orchestration/execution/thin-orchestrator-containers` (**Thin Orchestrator + Isolated Containers**): Orchestrator hanya mengatur jadwal, dependensi, retry, dan alerting; seluruh kerja berat dieksekusi pada container/pod terpisah per unit kerja.
  - `orchestration/execution/hybrid-pushdown` (**Hybrid Push-Down Execution**): Task kontrol dan glue ringan berjalan di worker/container, sementara beban berat didelegasikan (push-down) ke engine DWH atau platform eksternal secara asinkron.
- [ ] **Paradigma Desain Pipeline** *(Pilih 1)*: Task-based DAG klasik atau Asset/Dataset-driven.
  - `orchestration/model/task-based-dag` (**Task-Based DAG Model**): Paradigma orkestrasi berbasis urutan tugas eksplisit (extract -> transform -> test -> push_serving) dengan granularitas atomik dan batas tanggung jawab tegas.
  - `orchestration/model/asset-based` (**Asset-Based Orchestration Model**): Paradigma orkestrasi berbasis dependensi aset data (raw -> mart -> serving) dengan definisi materialisasi, partisi, dan freshness policy.
- [ ] **Engine Orchestrator** *(Pilih 1)*: Platform penjadwalan dan orkestrasi pipeline.
  - `orchestration/engine/airflow` (**Apache Airflow**): Standar pengembangan DAG, TaskFlow API, Datasets/Assets, Connections, Pools, dan operasional metadata DB Apache Airflow.
  - `orchestration/engine/dagster` (**Dagster**): Standar pengembangan Software-Defined Assets, Resources, Partitions, Asset Checks, dan operasional Daemon/Code Location Dagster.
  - `orchestration/engine/prefect` (**Prefect**): Standar pengembangan Flows, Tasks, Deployments, Work Pools, Concurrency Limits, dan operasional Prefect Server/Workers.
  - `orchestration/engine/kestra` (**Kestra**): Standar penulisan flow YAML deklaratif, namespace, plugin task runner, retry/timeout, dan operasional Kestra Server.
  - `orchestration/engine/lightweight-scheduler` (**Lightweight Scheduler (Cron / Systemd / Ofelia / GitHub Actions)**): Penjadwalan ringan berbasis Cron, systemd timer, Ofelia, atau GitHub Actions dengan file lock anti-overlap, wrapper window deterministik, dan alerting gagal.
- [ ] **Strategi Trigger & Sensor** *(Pilih 0 atau lebih)*: Pemicu eksekusi berdasarkan jadwal, event/file sensor, atau freshness aset.
  - `orchestration/trigger/scheduled-cron` (**Scheduled Cron Trigger**): Pemicuan pipeline berbasis interval atau ekspresi cron terstandar dalam UTC dengan staggering jadwal dan anti-overlap.
  - `orchestration/trigger/sensor-event-driven` (**Sensor & Event-Driven Trigger**): Pemicuan pipeline berbasis kedatangan file, webhook, atau event eksternal dengan pola deferrable/reschedule non-blocking dan deduplikasi idempoten.
  - `orchestration/trigger/asset-freshness-driven` (**Asset & Freshness-Driven Trigger**): Pemicuan otomatis aset downstream berdasarkan pembaruan aset upstream yang lulus Quality Gate serta deklarasi kebijakan freshness (SLA). *(Syarat: `orchestration/model/asset-based`)*
- [ ] **Pola Parallelism & Backfill** *(Pilih 1)*: Eksekusi sekuensial sederhana atau dynamic fan-out terpartisi.
  - `orchestration/parallelism/sequential-simple` (**Sequential & Simple Batch Execution**): Eksekusi task secara sekuensial atau batch kecil berurutan yang aman untuk sumber dengan rate-limit ketat serta host VPS berkapasitas terbatas.
  - `orchestration/parallelism/dynamic-fanout-partitioned` (**Dynamic Fan-Out & Partitioned Backfill**): Eksekusi paralel dinamis per partisi tanggal, tenant, atau sumber (dynamic task mapping / partitioned runs) dengan batas concurrency dan pool yang terkontrol.
- [ ] **Topologi Runtime Orchestrator** *(Pilih 1)*: Single-node VPS, multi-worker queue, atau Kubernetes/Managed Cloud.
  - `orchestration/runtime/single-node-vps` (**Single-Node VPS Runtime**): Menjalankan orchestrator pada satu VPS (Docker Compose / systemd) dengan tuning paralelisme konservatif dan isolasi resource agar tidak mengganggu DWH/Serving.
  - `orchestration/runtime/multi-worker-queue` (**Multi-Worker Queue Runtime**): Eksekusi terdistribusi berbasis antrean broker (mis. CeleryExecutor + Redis atau Prefect/Dagster multi-worker) dengan routing queue per profil beban.
  - `orchestration/runtime/kubernetes-or-managed` (**Kubernetes / Managed Cloud Runtime**): Eksekusi elastis berbasis pod dinamis (KubernetesExecutor/K8s Jobs) atau Managed Orchestrator Cloud dengan Workload Identity, pod resource spec, dan auto-cleanup.
- [ ] **Level Testing Orchestration (Pre-Deploy Dev & CI)** *(Pilih 1)*: Kedalaman DAG integrity test, verifikasi kebijakan pool/timeout, uji circuit breaker, dan dry-run backfill.
  - `orchestration/testing/light` (**Testing Orchestration Ringan (MVP)**): DAG integrity test otomatis memastikan seluruh definisi DAG/Asset dapat di-parse bebas syntax error dan bebas siklus (cycle).
  - `orchestration/testing/standard` (**Testing Orchestration Standar (Produksi)**): DAG integrity test ditambah verifikasi otomatis kebijakan wajib (catchup=False, execution_timeout, pool, max_active_runs) dan unit test branching/sensor.
  - `orchestration/testing/strict` (**Testing Orchestration Ketat (Production Critical)**): Cakupan penuh testing standar ditambah uji circuit breaker (push_serving diblokir saat quality_gate gagal) dan dry-run backfill/staging end-to-end.

---

## 6. Domain `OBSERVABILITY & MONITORING` (`docs/spec/OBSERVABILITY_SPEC.md`)

*Lewati bagian ini jika domain `observability` tidak aktif.*

### A. Spesifikasi Proyek Konkret (Tulis ke `OBSERVABILITY_SPEC.md`)
- [ ] **Matriks Tier Kekritisan & Target SLA:** pipeline/mart/endpoint mana yang masuk Tier-1 Critical vs Tier-2 Warning beserta target jam tayang atau latency maksimumnya.
- [ ] **Ambang Batas Anomali (Thresholds):** batas penurunan volume baris per tabel, batas null rate, toleransi selisih rekonsiliasi, lag CDC/WAL, p95 latency Serving, dan batas biaya/disk.
- [ ] **Lokasi & Retensi Tabel Audit Ledger:** tempat penyimpanan dan masa retensi `pipeline_runs`, `dq_results`, serta `serving_sync_status` (jika aktif).
- [ ] **Inventaris Kanal Alerting, Eskalasi & Runbook:** kanal Critical vs Warning, PIC tiap domain, serta langkah tindak lanjut singkat untuk insiden paling umum.

### B. Keputusan Arsitektur & Stack `data-playbook` (Catat Pilihan + Alasan di SPEC)
- [ ] **Stack Telemetry, Logging & Tracing** *(Pilih 1)*: Structured JSON logs, error tracking ber-PII scrub, atau Prometheus/Grafana/OpenTelemetry end-to-end.
  - `observability/telemetry/logs-only` (**Telemetry: Structured JSON Logs Terpusat (Ringan)**): Observabilitas hemat resource berbasis structured JSON logs di stdout/stderr dengan rotasi log Docker tanpa server metrik eksternal.
  - `observability/telemetry/logs-and-error-tracking` (**Telemetry: Structured Logs + Error Tracking (Sentry)**): Structured JSON logs dilengkapi pelacakan exception & stack trace terpusat (Sentry atau GlitchTip) dengan PII scrubbing dan tagging run_id.
  - `observability/telemetry/metrics-and-otel` (**Telemetry: Prometheus, Grafana & OpenTelemetry Tracing**): Observabilitas produksi penuh dengan metrik time-series (Prometheus/Grafana), distributed trace_id OpenTelemetry lintas tahap, dan dashboard SLA.
- [ ] **Tabel Audit & Metadata Ledger** *(Pilih 1)*: Pencatatan ringkasan eksekusi, hasil DQ, dan status sync ke tabel terstruktur yang mudah di-query.
  - `observability/audit-ledger/none` (**Audit Ledger: Tanpa Tabel Ledger Terpisah**): Pemantauan status eksekusi cukup mengandalkan log terstruktur dan UI bawaan Orchestrator tanpa membangun tabel audit khusus di database.
  - `observability/audit-ledger/sync-status-only` (**Audit Ledger: Tabel Status Sync Serving (serving_sync_status)**): Menyimpan riwayat sinkronisasi, kesegaran data, dan hasil rekonsiliasi DWH ke Serving dalam tabel ops.serving_sync_status.
  - `observability/audit-ledger/full-audit-ledger` (**Audit Ledger: Full Pipeline Metadata Ledger (SQL/BI Queryable)**): Pencatatan terstruktur seluruh siklus data ke tabel ops.pipeline_runs, ops.dq_results, dan ops.serving_sync_status untuk audit, SLA, dan dashboard kesehatan pipeline.
- [ ] **Sinyal Data & Infra Observability** *(Pilih 0 atau lebih)*: Sinyal deteksi silent data failure: SLA freshness, volume/schema drift, rekonsiliasi, & performa Serving/cost.
  - `observability/data-signals/freshness-sla` (**Data Signal: Freshness & SLA Jam Tayang**): Pemantauan keterlambatan kedatangan data di Raw, penyelesaian Mart, dan kesegaran Serving terhadap target SLA di OBSERVABILITY_SPEC.md.
  - `observability/data-signals/volume-schema-drift` (**Data Signal: Volume Anomaly, Schema Drift & Null Spike**): Deteksi otomatis penurunan/lonjakan jumlah baris terhadap baseline historis, perubahan skema tak terduga, dan lonjakan rasio NULL.
  - `observability/data-signals/reconciliation-drift` (**Data Signal: Cross-Layer Reconciliation Drift (Source <-> DWH <-> Serving)**): Pemantauan berkelanjutan atas selisih jumlah baris dan total agregat metrik kunci antar-lapisan untuk mendeteksi data hilang atau terduplikasi.
  - `observability/data-signals/serving-query-perf` (**Data Signal: Performa Query Serving, Infra VPS & Cost Telemetry**): Pemantauan slow query, p95 latency, saturasi connection pool Serving DB, disk/WAL lag VPS, serta bytes_scanned dan tren biaya DWH.
- [ ] **Kebijakan SLA, Alerting & Runbook** *(Pilih 1)*: Notifikasi gagal dasar atau SLA/freshness miss bertingkat anti-spam dengan tautan runbook.
  - `observability/alerting/basic-webhook` (**Alerting: Basic Failure Webhook (Slack / Telegram / Email)**): Notifikasi kegagalan pipeline dasar ke satu kanal webhook/chat dengan format pesan ringkas ber-run_id tanpa sistem eskalasi kompleks.
  - `observability/alerting/sla-tiered-runbook` (**Alerting: SLA Freshness Miss, Severity Tiering & Runbook**): Kebijakan alerting produksi bertingkat (Critical vs Warning) mencakup SLA/freshness miss, anti-alert-fatigue grouping, dan tautan runbook.

---

## 7. Keputusan Lintas-Domain (`BRIDGES` -> Catat di `docs/spec/PROJECT_SPEC.md`)

*Aktifkan saat proyek memakai minimal 2 domain data inti. Setiap pilihan otomatis menyinkronkan aturan di seluruh guide terdampak. (Catatan: `bridges/quality` fokus pada runtime data quality di produksi; pre-deploy testing diatur per domain masing-masing.)*

### A. Detail Spesifikasi Lintas-Domain (Tulis ke `PROJECT_SPEC.md`)
- [ ] **Daftar Field PII Nyata:** tabel/sumber dan kolom sensitif apa saja yang ada di proyek ini, serta perlakuan spesifiknya (drop / salted hash / mask).
- [ ] **Batas Kontrak & Data Owner:** siapa pemilik tiap domain/mart dan mekanisme koordinasi perubahan skema dengan tim konsumen.

### B. Opsi Bridges `data-playbook`
- [ ] **Disiplin Data Quality & Testing** *(Pilih 1)*: Kedalaman uji data, freshness, anomaly detection, dan rekonsiliasi lintas-pipeline.
  - `bridges/quality/dq-light` (**Data Quality Light (MVP)**): Disiplin kualitas data ringan untuk MVP: smoke check di Ingestion, not_null & unique primary key di Warehouse, cek row count Serving, dan gate dasar di Orchestration & CI.
  - `bridges/quality/dq-standard` (**Data Quality Standard (Produksi)**): Disiplin kualitas data standar produksi: validasi skema di Ingestion, full schema + source freshness + unit test di Warehouse, rekonsiliasi count & sum di Serving, serta quality gate di Orchestration & CI.
  - `bridges/quality/dq-strict` (**Data Quality Strict (Finansial & Enterprise)**): Disiplin kualitas data ketat: seluruh aturan dq-standard ditambah anomaly/volume drift detection, rekonsiliasi end-to-end toleransi nol finansial, dan regression check di CI.
- [ ] **Governance, PII & Data Privacy** *(Pilih 1)*: Kebijakan penanganan data pribadi sensitif dari Ingestion hingga Consumption.
  - `bridges/pii/pii-none` (**PII Policy: None (Non-PII Data)**): Proyek tidak memproses data pribadi sensitif; tetap menegakkan prinsip least privilege dasar, pencegahan kebocoran tidak sengaja, dan verifikasi bebas PII.
  - `bridges/pii/pii-mask-at-transform` (**PII Policy: Mask / Hash at Transform**): PII boleh mendarat di schema raw/landing terkunci ketat, lalu wajib di-mask, salted-hash, atau tokenize di lapisan Staging/Silver sehingga tidak pernah tampil mentah di Mart, Serving, maupun Consumption.
  - `bridges/pii/pii-strip-at-ingestion` (**PII Policy: Strip / Hash at Ingestion (Strict Privacy)**): Kebijakan privasi ketat (UU PDP / finansial / healthcare): PII mentah dilarang menyentuh DWH maupun Object Storage landing; wajib di-drop, di-salted-hash, atau dienkripsi sejak gerbang Ingestion.
- [ ] **Data Contract & Schema Evolution** *(Pilih 1)*: Kontrak pragmatis di hilir atau kontrak ketat tervalidasi CI end-to-end.
  - `bridges/contract/contract-pragmatic` (**Data Contract: Pragmatic (Downstream-Focused)**): Fleksibel di lapisan hulu (raw/staging) namun menjaga backward compatibility disiplin pada batas Serving dan Consumption (view/OpenAPI).
  - `bridges/contract/contract-enforced` (**Data Contract: Enforced End-to-End (CI-Gated)**): File kontrak eksplisit (YAML/JSON Schema/dbt Model Contracts + OpenAPI) pada setiap batas domain; perubahan breaking diblokir otomatis di CI sampai tersedia versi baru (v2) dan masa transisi.
- [ ] **Data Lineage & Catalog** *(Pilih 1)*: Lineage bawaan tool atau Data Catalog pusat (OpenLineage).
  - `bridges/lineage/lineage-light` (**Data Lineage: Light (Tool-Native Docs)**): Dokumentasi dan lineage bawaan tool (dbt docs, SQLMesh, Dagster Asset Graph) dilengkapi deskripsi kolom wajib pada Mart dan Serving serta metadata owner ringkas.
  - `bridges/lineage/lineage-central-catalog` (**Data Lineage: Central Catalog (OpenLineage / OpenMetadata / DataHub)**): Pengiriman lineage end-to-end otomatis (Ingestion -> DWH -> Serving -> Consumption) ke Data Catalog pusat berbasis OpenLineage beserta data owner dan klasifikasi sensitivitas.

---

## 8. Pilihan Konfigurasi `GIT & CI/CD` *(Tanpa File `GIT_SPEC.md`)*

*Domain `git` murni berisi aturan kerja (`GIT_GUIDE.md`). Cukup pilih konfigurasi di bawah untuk dipetakan ke `PLAYBOOK_FORM.md`.*

- [ ] **Strategi Branching** *(Pilih 1)*: Alur branch pengembangan hingga rilis produksi.
  - `git/branching/main-staging` (**Branching Strategy: Main + Staging**): Model dua branch jangka panjang (main untuk produksi dan staging untuk integrasi/verifikasi pipeline pra-rilis) dengan feature branch pendek.
  - `git/branching/trunk-main` (**Branching Strategy: Trunk-Based (Main + Short Feature Branches)**): Alur ramping berbasis satu branch utama (main) dengan feature branch berumur pendek, squash merge, dan CI ketat sebelum masuk main.
- [ ] **Skala Tim & Alur PR** *(Pilih 1)*: Solo ringan atau multi-role dengan CODEOWNERS lintas DE/AE/Consumer.
  - `git/team/solo` (**Skala Tim: Solo / Lean Self-Review**): Alur PR ringan tanpa CODEOWNERS kompleks untuk pengembang solo, tetap mengandalkan checklist self-review dan otomatisasi CI penuh sebagai pengaman.
  - `git/team/multi-role` (**Skala Tim: Multi-Role & CODEOWNERS**): Tata kelola PR lintas peran (Data Engineer, Analytics Engineer, Consumer/Backend/BI, Platform Ops) dengan file .github/CODEOWNERS dan persetujuan wajib per batas domain.
- [ ] **Strategi Tag Versioning** *(Pilih 1)*: Tag tunggal monorepo atau scoped per micro-app/unit.
  - `git/versioning/unified` (**Strategi Versioning: Unified Monorepo SemVer**): Satu versi SemVer tunggal untuk seluruh monorepo (vX.Y.Z) beserta aturan bump Major/Minor/Patch dan sinkronisasi tag Docker/rilis.
  - `git/versioning/scoped` (**Strategi Versioning: Scoped Per-Unit / Micro-App**): Versi SemVer independen per unit deploy (ingestor, warehouse, serving, api) agar rilis dan rollback tiap komponen tidak saling memaksa rebuild menyeluruh.
- [ ] **Strategi Data CI di Pull Request** *(Pilih 1)*: Static lint + unit test lokal atau Slim CI / ephemeral PR schema.
  - `git/data-ci/ci-static-unit` (**Data CI Mode: Static Analysis & Local Unit Tests**): Pipeline CI cepat dan hemat biaya tanpa koneksi ke DWH cloud/staging: menjalankan lint Python/SQL, parse/compile transformasi, DAG integrity, dan unit test lokal/DuckDB.
  - `git/data-ci/ci-ephemeral-slim` (**Data CI Mode: Ephemeral Schema & Slim CI**): Validasi PR menggunakan Slim CI (state:modified+) pada schema sementara pr_<num> di DWH Staging dengan kredensial terisolasi dan pembersihan otomatis saat PR ditutup.

---

## 9. Pilihan Konfigurasi `INFRA & OPS` *(Tanpa File `OPS_SPEC.md`)*

*Domain `ops` murni berisi aturan operasional (`OPS_GUIDE.md`). Cukup pilih konfigurasi di bawah untuk dipetakan ke `PLAYBOOK_FORM.md`.*

- [ ] **Topologi Infrastruktur & Hosting** *(Pilih 1)*: VPS Docker Compose, Cloud Managed Hybrid, atau Kubernetes Cluster.
  - `ops/hosting/vps-docker-compose` (**Infra Hosting: VPS + Docker Compose**): Operasional platform data pada satu atau beberapa VPS menggunakan Docker Compose, reverse proxy Caddy/Nginx ber-TLS, firewall UFW/private network, dan volume persisten terkelola.
  - `ops/hosting/cloud-managed-hybrid` (**Infra Hosting: Cloud Managed / Hybrid**): Operasional berbasis layanan Cloud Managed (DWH serverless, Object Storage, Cloud Run/ECS Jobs, Managed DB/Orchestrator) dengan Infrastructure as Code dan IAM least privilege.
  - `ops/hosting/kubernetes-cluster` (**Infra Hosting: Kubernetes Cluster**): Operasional platform data di Kubernetes dengan Helm/Kustomize GitOps, isolasi namespace, ResourceQuota, NetworkPolicy, Workload Identity, dan node pool terpisah.
- [ ] **Manajemen Secret** *(Pilih 1)*: Pengelolaan kredensial sumber, DWH, Serving, dan PII salt per environment.
  - `ops/secrets/env-vps` (**Manajemen Secret: .env Terkunci & GitHub Secrets (VPS)**): Pengelolaan rahasia pragmatis untuk VPS: template .env.example di Git, GitHub Environment Secrets untuk CI/CD, serta file .env.prod chmod 600 atau Docker Secrets di server.
  - `ops/secrets/cloud-secret-manager` (**Manajemen Secret: Cloud Secret Manager**): Pengelolaan rahasia terpusat melalui GCP Secret Manager, AWS Secrets Manager, atau Azure Key Vault dengan akses berbasis IAM, versioning, audit log, dan rotasi.
  - `ops/secrets/vault-infisical` (**Manajemen Secret: Vault / Infisical / Doppler**): Pengelolaan secret cloud-agnostic berbasis HashiCorp Vault, Infisical, atau Doppler dengan machine identity, secret injection per environment, dan audit trail terpusat.
- [ ] **Disiplin Biaya & Storage Lifecycle** *(Pilih 1)*: Guard resource/disk VPS atau FinOps biaya query/storage cloud.
  - `ops/cost/cost-vps-resource` (**Guardrail Biaya & Resource: VPS Resource & Storage Lifecycle**): Pengendalian kapasitas VPS (batas RAM/CPU container, disk alert, rotasi partisi/log, VACUUM/compaction terjadwal, dan lifecycle Object Storage lokal) agar stabil tanpa upgrade boros.
  - `ops/cost/cost-cloud-finops` (**Guardrail Biaya & Storage Lifecycle: Cloud FinOps**): Disiplin FinOps cloud untuk mencegah tagihan membengkak: guardrail query (maximum_bytes_billed, auto-suspend), lifecycle tiering Object Storage, query tagging, dan budget alert.

---

## 10. Jembatan ke Tahap 2 (Kompilasi Aturan `data-playbook`)

Setelah seluruh keputusan kritis di `docs/spec/*.md` berstatus **`[Putusan]`**:

1. Centang `- [x]` seluruh domain aktif dan ID modul terpilih pada `PLAYBOOK_FORM.md` (atau pilih secara visual melalui Web Form `data-playbook`).
2. Verifikasi kompatibilitas dan pratinjau file tanpa menulis perubahan apa pun:
   ```bash
   pnpm dlx github:Ardiyanto24/data-playbook init --config PLAYBOOK_FORM.md --dry-run
   ```
3. Jika hasil pratinjau valid, kompilasi seluruh panduan teknis proyek (`docs/guide/*_GUIDE.md`, `.guides.json`, dan `AGENTS.md` berpasangan):
   ```bash
   pnpm dlx github:Ardiyanto24/data-playbook init --config PLAYBOOK_FORM.md
   ```
4. Pastikan AI coding agent membaca pasangan `docs/spec/*_SPEC.md` + `docs/guide/*_GUIDE.md` melalui tabel routing di `AGENTS.md` sebelum menulis kode.
