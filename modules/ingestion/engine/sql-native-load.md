---
id: ingestion/engine/sql-native-load
domain: ingestion
group: engine
title: SQL / CLI Native Load
description: Transfer data bulk berkecepatan tinggi berbasis SQL/CLI native (COPY, bq load, DuckDB, Sling) dengan staging table, transaksi atomik, dan proteksi sumber
order: 12
provides:
  - ingest:sql-cli
---

## Engine Ingestion: SQL / CLI Native Load (`COPY`, `bq load`, DuckDB, Sling)

Gunakan engine bulk SQL/CLI native untuk perpindahan volume besar DB-to-DB atau File-to-DWH tanpa overhead serialisasi baris di Python:

1. **Pola Staging-First & Atomic Commit:**
   - **Dilarang** menjalankan `COPY` / `LOAD` / `sling run` yang menimpa langsung tabel raw aktif tanpa mekanisme staging atau isolasi partisi.
   - Alur standar wajib: muat data ke tabel staging sementara (`raw._stg_<resource>_<batch_id>`) atau partisi terisolasi -> tambahkan/validasi kolom audit (`_ingested_at`, `_source`, `_resource`, `_batch_id`) -> lakukan swap atomik atau `DELETE + INSERT` / `MERGE` dalam satu transaksi -> bersihkan tabel staging.
   - Definisikan konfigurasi Sling (`replication.yaml`) atau skrip SQL/CLI secara deklaratif di dalam repositori (Git-versioned) tanpa kredensial tertanam.

2. **Format Transfer & Efisiensi I/O:**
   - Utamakan format terkompresi dan bertipe jelas (**Parquet** atau **CSV/NDJSON terkompresi gzip/zstd** dengan delimiter, quote, escape, dan encoding `UTF-8` eksplisit).
   - Pada PostgreSQL `COPY` / DuckDB `COPY`, aktifkan streaming pipe/stdout atau file chunk terkompresi agar tidak menghabiskan disk lokal container.
   - Pada `bq load` atau cloud native loader, wajib tentukan `--source_format`, `--write_disposition` eksplisit, serta schema definition eksplisit (atau kontrol schema update sesuai kebijakan proyek) — hindari `--autodetect` buta pada data keuangan/kritis.

3. **Kontrol Incremental, Tipe Data & Proteksi Sumber:**
   - Untuk transfer DB-to-DB via Sling atau DuckDB `ATTACH`, gunakan `update_key` ter-index (`updated_at` / monotonic ID) dengan parameter batas window eksplisit; hindari query `SELECT *` tanpa daftar kolom dan filter rentang waktu.
   - Pastikan pemetaan tipe numerik uang (`NUMERIC`/`DECIMAL`) dan timestamp (`UTC`) tidak terdegradasi menjadi `DOUBLE` atau timestamp tanpa zona waktu saat melewati engine perantara.
   - Tetapkan `statement_timeout` di sisi sumber maupun target, serta batasi paralelisme tabel (`concurrency`) agar tidak membebani koneksi OLTP sumber.

4. **Error Handling & Observability:**
   - Setiap perintah CLI (`psql -v ON_ERROR_STOP=1`, `bq load`, `duckdb`, `sling run`) wajib dijalankan dalam mode fail-fast sehingga error parsial langsung mengembalikan exit code non-zero.
   - Tangkap metrik jumlah baris dimuat, durasi, dan batch ID dari output loader/query verifikasi lalu tulis ke structured log standar.

<!-- checklist -->
- [ ] Semua bulk load memakai alur staging-first + swap/merge atomik (tidak menimpa tabel target secara non-atomik) dan konfigurasi SQL/Sling tersimpan deklaratif di Git
- [ ] Format transfer (Parquet/CSV/NDJSON), encoding `UTF-8`, kompresi, tipe uang (`DECIMAL`), dan zona waktu `UTC` ditetapkan eksplisit tanpa autodetect buta
- [ ] Eksekusi CLI mengaktifkan mode fail-fast (mis. `ON_ERROR_STOP=1`), menetapkan timeout, dan membatasi konkurensi agar tidak membebani DB sumber
- [ ] Kredensial diinjeksi lewat environment variable/secret manager (bukan plaintext di file konfigurasi) dan metrik baris serta durasi tercatat di structured log
