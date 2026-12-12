---
id: warehouse/engine/snowflake
domain: warehouse
group: engine
title: Snowflake (Cloud Data Platform)
description: Cloud DWH Snowflake dengan isolasi virtual warehouse, auto-suspend, clustering terukur, Zero-Copy Cloning, Time Travel, dan FinOps ops
order: 54
provides:
  - dwh:snowflake
  - dwh:sql
  - dwh:cloud
conflicts:
  - warehouse/engine/postgres-dwh
  - warehouse/engine/duckdb
  - warehouse/engine/clickhouse
  - warehouse/engine/bigquery
  - warehouse/engine/open-lakehouse
---

<!-- target: warehouse -->

## Storage Engine: Snowflake (Cloud Data Platform)

Snowflake memisahkan compute (*Virtual Warehouses*) dari storage berbasis micro-partition. Efisiensi biaya dan performa bergantung pada pemisahan workload, *micro-partition pruning*, dan disiplin ukuran warehouse.

1. **Micro-Partition Pruning & Clustering:**
   - Andalkan natural ingestion order terlebih dahulu; hanya tambahkan **`CLUSTER BY`** pada tabel sangat besar (> 1 TB atau dengan rasio pruning buruk pada `SYSTEM$CLUSTERING_INFORMATION`) karena *Automatic Clustering* menagih kredit latar belakang berkelanjutan.
   - Tulis predikat `WHERE` secara *sargable* pada kolom tanggal/clustering key tanpa fungsi pembungkus agar Snowflake memangkas micro-partition maksimal.
   - Gunakan `NUMBER(18, 2)` / `DECIMAL(18, 2)` untuk uang dan `TIMESTAMP_TZ` / `TIMESTAMP_NTZ` (konsisten UTC dengan `TIMEZONE = 'UTC'` pada sesi/role) untuk waktu.

2. **Materialisasi & Pola Transformasi:**
   - Gunakan **`TRANSIENT TABLE`** (tanpa Fail-Safe 7 hari) untuk lapisan staging/intermediate yang dapat dibangun ulang dari `raw` agar tidak membayar biaya penyimpanan Fail-Safe ganda saat rebuild rutin.
   - Untuk model incremental besar, pastikan kondisi `MERGE` menyertakan filter rentang tanggal/kunci partisi target agar tidak memindai seluruh micro-partition tabel tujuan.
   - Manfaatkan **Zero-Copy Cloning** (`CREATE DATABASE/SCHEMA ... CLONE ...`) untuk environment `staging`/CI PR guna menguji perubahan pada struktur data realistis tanpa menyalin storage fisik.
   - Jangan gunakan `VARIANT` mentah sampai ke lapisan Mart/BI; ekstrak dan cast ke kolom bertipe eksplisit sejak lapisan Staging/Silver.

<!-- checklist -->
- [ ] Tabel staging/intermediate yang dapat dibangun ulang menggunakan `TRANSIENT TABLE` untuk menghindari biaya Fail-Safe berlebih
- [ ] `CLUSTER BY` hanya dipasang secara terukur pada tabel besar yang terbukti membutuhkan pruning, dengan klausa `WHERE` bebas fungsi pembungkus
- [ ] Kolom `VARIANT` diekstrak ke tipe eksplisit sejak Staging/Silver, dengan `NUMBER`/`DECIMAL` untuk uang dan timezone sesi terkunci `UTC`
- [ ] Environment staging/CI memanfaatkan Zero-Copy Cloning alih-alih menyalin ulang data fisik

<!-- target: ops -->

## Operasi, Virtual Warehouse FinOps & Backup Snowflake

1. **Isolasi Virtual Warehouse & Resource Monitors:**
   - Pisahkan **Virtual Warehouse** berdasarkan jenis beban kerja agar tidak saling berebut cache dan memudahkan atribusi kredit: `WH_INGEST`, `WH_TRANSFORM`, `WH_SERVING_BI`, `WH_ADHOC`.
   - Mulai dari ukuran terkecil (`X-SMALL`), naikkan hanya jika *Query Profile* membuktikan *spilling to remote storage* signifikan.
   - Wajib aktifkan **`AUTO_SUSPEND = 60`** (detik) dan **`AUTO_RESUME = TRUE`** pada seluruh warehouse non-streaming, plus **`STATEMENT_TIMEOUT_IN_SECONDS`** ketat per warehouse (mis. 900s untuk transform, 120s untuk BI/ad-hoc).
   - Pasang **Resource Monitor** pada level akun dan per warehouse dengan aksi `NOTIFY` (75%, 90%) dan `SUSPEND` (100%) untuk mencegah lonjakan kredit tak terkendali.

2. **Time Travel, Retensi & RBAC:**
   - Atur `DATA_RETENTION_TIME_IN_DAYS` terukur per lapisan: 1 hari untuk tabel staging/transient, 7–30 hari untuk tabel `raw` dan `mart` produksi (sesuai edisi akun & kebutuhan audit).
   - Untuk kebutuhan Disaster Recovery lintas-region/cloud, gunakan **Database Replication** atau export terjadwal (`COPY INTO @stage`) ke object storage eksternal ber-versioning.
   - Terapkan hierarki RBAC ketat (`SYSADMIN`, `TRANSFORM_ROLE`, `INGEST_ROLE`, `BI_READER_ROLE`); dilarang menjalankan pipeline harian menggunakan `ACCOUNTADMIN`.

<!-- checklist -->
- [ ] Virtual Warehouse dipisah per workload (`INGEST`, `TRANSFORM`, `BI`, `ADHOC`) dengan `AUTO_SUSPEND = 60`, `AUTO_RESUME = TRUE`, dan `STATEMENT_TIMEOUT` aktif
- [ ] Resource Monitor dengan ambang notifikasi dan suspend kredit terpasang di level akun dan warehouse utama
- [ ] `DATA_RETENTION_TIME_IN_DAYS` disetel proporsional per lapisan dan pipeline berjalan dengan role least-privilege (dilarang memakai `ACCOUNTADMIN`)
