---
id: ingestion/landing/direct-dwh-raw
domain: ingestion
group: landing
title: Direct DWH Raw Schema
description: Pendaratan data langsung ke schema raw.* di dalam DWH dengan isolasi hak akses, staging sementara, dan bulk load terukur tanpa object storage terpisah
order: 60
conflicts:
  - ingestion/landing/object-storage-landing
---

## Zona Pendaratan: Direct DWH Raw (`raw.*`)

Data hasil ekstraksi dimuat langsung ke schema/dataset `raw` (atau `raw_<source>`) di dalam engine DWH tanpa perantara bucket object storage terpisah:

1. **Isolasi Schema & Penamaan Tabel Raw:**
   - Seluruh tabel hasil ingestion ditempatkan secara eksklusif di schema `raw` (atau `raw_<source>`), dengan konvensi nama `raw.<source>__<resource>` atau `raw_<source>.<resource>` yang konsisten.
   - **Dilarang** menulis data ingestion langsung ke schema `staging`, `silver`, `mart`, atau `serving`.
   - Role/credential milik extractor hanya diberi hak tulis pada schema `raw` (serta schema staging sementara `_raw_stg`), tanpa hak memodifikasi tabel transformasi downstream.

2. **Bulk Load & Transaksi Atomik (Anti-Lock & Anti-Partial Load):**
   - Gunakan protokol bulk write native milik DWH (PostgreSQL `COPY`, ClickHouse native/HTTP batch insert, BigQuery Load Job, Snowflake `COPY`/`PUT`) — **dilarang** melakukan loop `INSERT` baris per baris yang merusak performa DWH.
   - Selalu gunakan tabel staging sementara (`_stg_<resource>_<batch_id>`) untuk operasi Full Refresh (atomic swap) atau Incremental Merge/Delete-Insert dalam transaksi terukur, dan pastikan tabel staging dibersihkan setelah transaksi selesai atau gagal.

3. **Partisi, Housekeeping & Kebersihan Raw:**
   - Pada tabel raw berukuran besar, terapkan partisi berbasis waktu (`_ingested_at` atau tanggal transaksi) agar operasi delete-insert, backfill, dan pembersihan data lama (*retention pruning*) cepat tanpa full scan.
   - Simpan data mentah apa adanya (immutable) beserta kolom audit `_ingested_at`, `_source`, `_resource`, `_batch_id`; jalankan pemeliharaan rutin engine DWH (mis. `ANALYZE`/`VACUUM` atau optimasi partisi) setelah bulk load besar bila diperlukan.

<!-- checklist -->
- [ ] Seluruh data mendarat khusus di schema `raw` dengan role tulis terisolasi (tanpa akses tulis ke `staging`/`mart`/`serving`)
- [ ] Pemuatan memakai protokol bulk load + tabel staging sementara untuk commit atomik (tanpa loop `INSERT` baris per baris dan tanpa partial load)
- [ ] Tabel raw besar dipartisi berbasis waktu untuk mendukung backfill idempoten dan pembersihan partisi yang efisien
