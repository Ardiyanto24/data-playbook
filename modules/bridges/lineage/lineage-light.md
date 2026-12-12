---
id: bridges/lineage/lineage-light
domain: bridge
group: lineage
title: "Data Lineage: Light (Tool-Native Docs)"
description: Dokumentasi dan lineage bawaan tool (dbt docs, SQLMesh, Dagster Asset Graph) dilengkapi deskripsi kolom wajib pada Mart dan Serving serta metadata owner ringkas.
order: 40
conflicts:
  - bridges/lineage/lineage-central-catalog
---

<!-- target: ingestion -->
## Data Lineage: Light (Ingestion)

Menjaga keterlacakan asal data dari sumber hingga tabel raw menggunakan metadata konsisten tanpa infrastruktur catalog tambahan.

### Aturan Lineage Light di Ingestion
- **Metadata Asal Konsisten:** setiap record/file raw wajib menyertakan `_source`, `_resource`, `_batch_id`, dan `_ingested_at` yang namanya konsisten dengan deklarasi `sources.yml` di Warehouse.
- **Inventaris Sumber Ringkas:** setiap modul extractor memiliki docstring/YAML singkat berisi sistem asal, endpoint/tabel sumber, cadence, dan target landing table/prefix.

<!-- checklist -->
- [ ] Penamaan `_source` dan `_resource` di Ingestion konsisten 1-ke-1 dengan deklarasi source di lapisan Warehouse.
- [ ] Setiap modul sumber mendokumentasikan asal sistem, cadence, dan target raw/landing secara ringkas.

<!-- target: warehouse -->
## Data Lineage: Light (Warehouse)

Memanfaatkan DAG lineage bawaan tool transformasi (`dbt docs`, SQLMesh UI, atau graf dependensi SQL) dengan disiplin referensi dan dokumentasi kolom.

### Aturan Lineage Light di Warehouse
- **Wajib `source()` & `ref()` (Anti Hardcode Nama Tabel):** seluruh query transformasi dilarang menulis nama tabel mentah secara literal (`FROM raw.orders`) — wajib menggunakan fungsi referensi tool (`{{ source('commerce', 'orders') }}`, `{{ ref('stg_orders') }}`) agar graf lineage otomatis 100% akurat.
- **Deskripsi & Owner Wajib di Mart:** setiap tabel Mart/Gold wajib memiliki `description`, `meta.owner`, `meta.grain`, dan deskripsi seluruh kolom utama pada file YAML schema agar `dbt docs` langsung bisa dibaca tim bisnis/analis.

<!-- checklist -->
- [ ] Seluruh query transformasi memakai `source()`/`ref()` (tanpa hardcode nama tabel lintas model) sehingga graf lineage bawaan utuh.
- [ ] Setiap tabel Mart/Gold memiliki deskripsi tabel, `owner`, definisi grain, dan deskripsi kolom pada YAML dokumentasi.

<!-- target: serving -->
## Data Lineage: Light (Serving)

Menghubungkan secara jelas setiap tabel Serving ke model Mart DWH asalnya.

### Aturan Lineage Light di Serving
- **Mapping Eksplisit DWH -> Serving:** cantumkan komentar DDL (`COMMENT ON TABLE` / `COMMENT ON COLUMN`) atau file konfigurasi deklaratif (`serving_manifest.yaml`) yang memetakan setiap tabel Serving ke sumber Mart DWH, jadwal push, dan pemiliknya.

<!-- checklist -->
- [ ] Setiap tabel Serving terdokumentasi jelas pemetaannya ke tabel Mart DWH asal (melalui manifest push atau SQL `COMMENT`).
- [ ] Definisi kolom utama di Serving menyertakan deskripsi satuan/format (mis. mata uang, timezone tanggal) yang konsisten dengan Mart.

<!-- target: consumption -->
## Data Lineage: Light (Consumption)

Memastikan pemilik dashboard BI dan endpoint API mudah mengetahui tabel Serving mana yang menjadi sumber datanya.

### Aturan Lineage Light di Consumption
- **Referensi Sumber di View/Endpoint:** setiap view BI (`bi.*`) dan spesifikasi endpoint OpenAPI wajib menyertakan komentar/deskripsi yang menyebut tabel Serving asal serta tautan ke `CONSUMPTION_SPEC.md` / dokumentasi Mart.

<!-- checklist -->
- [ ] Setiap view BI dan endpoint Data API mendokumentasikan tabel Serving sumber beserta definisi metrik kuncinya.
- [ ] Perubahan nama/rumus metrik disinkronkan antara dokumentasi Mart dan deskripsi dashboard/OpenAPI.

<!-- target: orchestration -->
## Data Lineage: Light (Orchestration)

Memastikan graf eksekusi orchestrator menampilkan alur hulu-ke-hilir yang mudah dibaca operator saat investigasi insiden.

### Aturan Lineage Light di Orchestration
- **Tags & Metadata Pipeline Jelas:** setiap DAG/Asset wajib diberi `tags` domain (`["commerce", "mart", "serving"]`), `owner`, dan `doc_md` ringkas yang menjelaskan upstream/downstream utamanya.
- **Sinkronisasi Artefak Docs:** bila memakai `dbt docs`, publikasikan artifact `manifest.json`/`catalog.json` statis (mis. via GitHub Pages internal atau UI Dagster/Airflow) pada setiap rilis ke branch utama.

<!-- checklist -->
- [ ] Setiap DAG/Asset memiliki `owner`, `tags` domain, dan dokumentasi ringkas alur upstream-downstream.
- [ ] Artefak dokumentasi/lineage bawaan tool (`manifest.json` / `dbt docs`) diperbarui otomatis pada pipeline rilis utama.
