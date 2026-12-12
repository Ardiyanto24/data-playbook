---
id: warehouse/engine/open-lakehouse
domain: warehouse
group: engine
title: Open Lakehouse (Apache Iceberg / Delta Lake)
description: Storage tabel terbuka di atas Object Storage (S3/GCS/MinIO) dengan ACID, schema evolution, compaction, snapshot expiration, dan catalog governance
order: 55
provides:
  - dwh:lakehouse
  - dwh:sql
conflicts:
  - warehouse/engine/postgres-dwh
  - warehouse/engine/duckdb
  - warehouse/engine/clickhouse
  - warehouse/engine/bigquery
  - warehouse/engine/snowflake
auto_include:
  - ingestion/landing/object-storage-landing
---

<!-- target: warehouse -->

## Storage Engine: Open Lakehouse (Apache Iceberg / Delta Lake)

Open Lakehouse menyimpan tabel ACID terbuka di atas Object Storage (S3/GCS/MinIO) sehingga beberapa engine komputasi (Spark, Trino, DuckDB, Polars) dapat membaca tabel yang sama tanpa vendor lock-in.

1. **Desain Tabel, Partitioning & Catalog:**
   - Wajib gunakan **Metadata Catalog** terpusat (REST Catalog / Polaris / Nessie / Unity / Glue / Hive Metastore) — dilarang mengakses tabel lakehouse secara acak lewat path S3 mentah tanpa melalui catalog karena berisiko merusak isolasi transaksi ACID.
   - Rancang partitioning terukur (pada Iceberg manfaatkan **Hidden Partitioning** seperti `days(ordered_at)` atau `months(ordered_at)` tanpa perlu membuat kolom partisi duplikat; pada Delta gunakan `PARTITIONED BY` kasar atau **Liquid Clustering**).
   - Terapkan sorting/Z-Ordering (atau `write.distribution-mode` + sort order pada Iceberg) pada kolom filter selektif (`tenant_id`, `order_date`, `customer_id`) agar statistik min/max file Parquet memangkas pembacaan optimal.

2. **Schema Evolution & Pola Write ACID:**
   - Gunakan mekanisme **schema evolution resmi table format** (Iceberg field-ID tracking / Delta column mapping), bukan menimpa file Parquet mentah dengan skema berbeda di direktori yang sama.
   - Hindari terlalu banyak commit kecil beruntun (*small files problem*): targetkan ukuran file data **128 MB – 512 MB** per partisi.
   - Untuk pola `MERGE`/`UPDATE`/`DELETE` sering pada Iceberg, pilih secara sadar antara **Copy-on-Write (CoW)** (baca paling cepat, cocok untuk batch harian) vs **Merge-on-Read (MoR)** (tulis cepat untuk CDC/streaming, wajib compaction terjadwal).
   - Gunakan `DECIMAL(18, 2)` untuk nilai uang dan `TIMESTAMP` UTC (`TIMESTAMPTZ` / `TimestampType` UTC) konsisten lintas engine pembaca.

<!-- checklist -->
- [ ] Seluruh baca/tulis tabel Iceberg/Delta melalui Metadata Catalog terpusat (tidak bypass langsung ke path file mentah)
- [ ] Strategi partitioning (Hidden Partitioning / Liquid Clustering) dan sort order/Z-Order diselaraskan dengan filter query utama
- [ ] Pola write menghindari small files (target 128–512 MB/file) serta memilih CoW vs MoR secara sadar sesuai frekuensi mutasi
- [ ] Perubahan skema memakai evolusi resmi table format dengan tipe `DECIMAL` untuk uang dan timestamp UTC lintas engine

<!-- target: ops -->

## Operasi, Table Maintenance & Backup Open Lakehouse

Tabel terbuka di Object Storage **tidak merapikan dirinya sendiri secara otomatis** seperti managed DWH; tanpa maintenance terjadwal, biaya storage dan latency metadata akan terus membengkak.

1. **Jadwal Table Maintenance Wajib (Automated Jobs):**
   - **File Compaction (`rewrite_data_files` / `OPTIMIZE`):** jadwalkan harian/mingguan pada partisi aktif untuk menggabungkan file kecil dan menerapkan Z-Order/sort order.
   - **Snapshot Expiration (`expire_snapshots` / `VACUUM`):** jadwalkan berkala untuk menghapus snapshot lama di luar jendela Time Travel (mis. retensi 7–14 hari; pastikan retensi > durasi job pembaca terlama agar tidak memicu error *file not found*).
   - **Orphan File Cleanup (`remove_orphan_files`):** jadwalkan mingguan/bulanan untuk membersihkan file Parquet yatim bekas job gagal yang tidak tercatat di metadata aktif (wajib gunakan jeda umur aman >= 3 hari).
   - **Manifest Compaction (`rewrite_manifests` pada Iceberg):** jaga agar ukuran file metadata/manifest tetap ramping.

2. **Backup Catalog, Object Storage & Disaster Recovery:**
   - Backup **Metadata Catalog DB** (mis. Postgres backend untuk REST Catalog/HMS) secara harian terenkripsi ke off-host; kehilangan catalog berarti kehilangan pointer ke seluruh tabel meski file Parquet masih ada.
   - Aktifkan **Object Storage Versioning** / lifecycle non-current version expiration yang selaras dengan retensi `VACUUM`/`expire_snapshots` (jangan menonaktifkan penghapusan selamanya tanpa lifecycle rule, agar storage tidak membengkak ganda).
   - Pisahkan bucket/prefix antara `dev`, `staging`, dan `prod` dengan IAM policy ketat agar job `VACUUM`/cleanup non-prod mustahil menyentuh data produksi.

<!-- checklist -->
- [ ] Job maintenance terjadwal aktif untuk compaction (`rewrite_data_files`/`OPTIMIZE`), snapshot expiration (`expire_snapshots`/`VACUUM`), dan orphan file cleanup
- [ ] Metadata Catalog DB memiliki backup harian terenkripsi dan uji restore terverifikasi
- [ ] Kebijakan versioning/lifecycle Object Storage selaras dengan retensi snapshot dan terisolasi ketat antar environment (`dev`/`staging`/`prod`)
