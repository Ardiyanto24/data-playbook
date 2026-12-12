---
id: warehouse/engine/duckdb
domain: warehouse
group: engine
title: DuckDB (Embedded / Self-Hosted / MotherDuck)
description: Engine OLAP columnar embedded/serverless di atas Parquet/Object Storage dengan disiplin single-writer, memory limit, dan backup file/Parquet
order: 51
provides:
  - dwh:duckdb
  - dwh:sql
  - dwh:vps
conflicts:
  - warehouse/engine/postgres-dwh
  - warehouse/engine/clickhouse
  - warehouse/engine/bigquery
  - warehouse/engine/snowflake
  - warehouse/engine/open-lakehouse
---

<!-- target: warehouse -->

## Storage Engine: DuckDB (Embedded / Local / MotherDuck)

DuckDB adalah engine OLAP columnar in-process yang sangat cepat membaca Parquet/Object Storage, tetapi memiliki batasan konkurensi tulis yang wajib dipatuhi secara ketat.

1. **Disiplin Single-Writer Concurrency (Kritis):**
   - File database lokal DuckDB (`*.duckdb`) hanya mengizinkan **1 proses writer pada satu waktu** (atau banyak proses `READ_ONLY`).
   - Dilarang menjalankan dua job transformasi/ingestion menulis bersamaan ke file `.duckdb` yang sama — akan langsung gagal dengan file lock error. Serialisasikan write melalui pool/lock orchestrator (`concurrency = 1` pada file DB) atau tulis hasil per partisi ke **file Parquet terpisah di Object Storage** lalu baca via view/external table.
   - Jangan gunakan file `.duckdb` lokal sebagai backend multi-user read/write langsung untuk aplikasi web; push hasil akhir ke Serving Store (mis. PostgreSQL via `ATTACH ... TYPE POSTGRES`) atau gunakan MotherDuck bila butuh akses cloud bersama.

2. **Optimasi Parquet, Memory & Spill-to-Disk:**
   - Simpan data `raw`/landing dalam format **Parquet terpartisi Hive** (`dt=YYYY-MM-DD/*.parquet`) dengan ukuran row group ideal (~100k–1M baris, ukuran file ~64–256 MB) agar *predicate pushdown* dan *projection pushdown* bekerja maksimal.
   - Setiap sesi/skrip DuckDB wajib mengatur guard eksplisit agar tidak memicu Linux OOM-killer:
     ```sql
     SET memory_limit = '4GB';
     SET threads = 4;
     SET temp_directory = '/tmp/duckdb_spill';
     SET preserve_insertion_order = false;
     ```
   - Hindari memproses ribuan file Parquet/JSON sangat kecil (< 1 MB) secara berulang; lakukan compaction berkala ke file berukuran seragam.

3. **SQL & Tipe Data DuckDB:**
   - Gunakan `DECIMAL(18, 2)` / `HUGEINT` untuk nilai uang dan `TIMESTAMPTZ` (UTC) untuk timestamp; aktifkan `SET TimeZone = 'UTC'` di awal setiap sesi agar parsing/casting timestamp tidak bergantung pada timezone OS host.
   - Manfaatkan `QUALIFY` untuk deduplikasi bersih dan `COPY (...) TO '...parquet' (FORMAT PARQUET, COMPRESSION ZSTD)` saat mengekspor hasil mart/arsip.

<!-- checklist -->
- [ ] Akses tulis ke file `.duckdb` diserialisasikan (single-writer lock/pool) tanpa dua job menulis bersamaan ke file yang sama
- [ ] Setiap koneksi DuckDB menetapkan `memory_limit`, `threads`, `temp_directory`, dan `TimeZone = 'UTC'` secara eksplisit
- [ ] Data landing/eksternal disimpan dalam Parquet terpartisi Hive berukuran proporsional untuk memaksimalkan predicate dan projection pushdown
- [ ] File `.duckdb` tidak pernah diekspos sebagai database baca-tulis langsung multi-user aplikasi (hasil matang di-push ke Serving Store)

<!-- target: ops -->

## Operasi, Maintenance & Backup DuckDB

1. **Manajemen Storage, WAL & Temp Spill:**
   - Sediakan direktori `temp_directory` pada disk SSD lokal dengan kuota ruang kosong minimal 2x ukuran dataset terbesar yang di-sort/join agar spill-to-disk tidak memenuhi root partition VPS.
   - Jalankan `CHECKPOINT;` secara eksplisit setelah batch write besar selesai agar file `.duckdb.wal` tergabung rapi ke file utama dan tidak membengkak.
   - Pin versi DuckDB secara identik di seluruh container (ingestion, transformasi, serving pusher) karena kompatibilitas format file `.duckdb` antar versi minor bisa berubah; uji migrasi file sebelum upgrade versi.

2. **Backup & Disaster Recovery:**
   - Dilarang menyalin file `.duckdb` menggunakan `cp`/`rsync` ketika ada proses writer yang sedang membuka file tersebut (rawan korup).
   - Lakukan backup konsisten di luar jendela write atau gunakan perintah native `EXPORT DATABASE 's3://.../backup_YYYYMMDD' (FORMAT PARQUET, COMPRESSION ZSTD);` (atau snapshot object storage jika seluruh sumber kebenaran sudah berada di Parquet + skrip transformasi idempoten di Git).
   - Verifikasi hasil backup secara berkala dengan `IMPORT DATABASE` pada direktori scratch dan pastikan versi ekstensi (`httpfs`, `postgres`, `aws`) ter-pin atau ter-preinstall di Docker image.

<!-- checklist -->
- [ ] Versi DuckDB di-pin seragam di semua container pipeline dan ekstensi yang dipakai terverifikasi saat build image
- [ ] `CHECKPOINT` dijalankan pasca batch write besar dan direktori `temp_directory` dipantau agar tidak memenuhi disk VPS
- [ ] Backup dilakukan secara konsisten (off-write snapshot atau `EXPORT DATABASE` ke Parquet off-host), bukan salin file mentah saat writer aktif
