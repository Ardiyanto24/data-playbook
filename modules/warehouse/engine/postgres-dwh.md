---
id: warehouse/engine/postgres-dwh
domain: warehouse
group: engine
title: PostgreSQL (Self-Hosted DWH)
description: PostgreSQL sebagai engine DWH dengan declarative partitioning, BRIN/B-Tree index, bulk COPY, serta maintenance VACUUM dan backup
order: 50
provides:
  - dwh:postgres
  - dwh:sql
  - dwh:vps
conflicts:
  - warehouse/engine/duckdb
  - warehouse/engine/clickhouse
  - warehouse/engine/bigquery
  - warehouse/engine/snowflake
  - warehouse/engine/open-lakehouse
---

<!-- target: warehouse -->

## Storage Engine: PostgreSQL sebagai Data Warehouse

PostgreSQL adalah engine row-oriented; agar performa analitik tetap cepat dan bebas bloat, desain tabel dan pola eksekusi transformasi wajib mematuhi disiplin berikut:

1. **Partitioning & Indexing Analitik:**
   - Tabel fakta/raw yang diperkirakan melampaui **10 juta baris atau > 5 GB** wajib memakai **declarative `PARTITION BY RANGE`** (bulanan/mingguan pada kolom tanggal bisnis atau `_ingested_at`). Hindari ribuan partisi harian kecil yang memperlambat query planner.
   - Gunakan **BRIN index** untuk kolom timestamp/tanggal yang tersusun berurutan secara fisik pada tabel append-only besar (ukuran index < 1% dari B-Tree), dan **B-Tree composite index** pada key join/filter selektif (`(tenant_id, order_date)` atau primary key `MERGE`).
   - Buat index **setelah** bulk load awal pada tabel staging/rebuild penuh, bukan memelihara 5+ index selama proses insert jutaan baris.

2. **Pola Write, Bulk Load & Anti-Bloat:**
   - Wajib gunakan **`COPY`** (atau `INSERT ... SELECT` batch) untuk pemuatan data besar; dilarang melakukan `UPDATE` massal menyapu seluruh tabel karena MVCC PostgreSQL menghasilkan *dead tuples* masif dan membengkakkan disk 2x lipat.
   - Untuk model incremental, utamakan **partition swap / `DELETE` dalam partisi + `INSERT`** atau **`MERGE`** terbatas pada jendela partisi lookback, bukan `UPDATE` tanpa filter partisi.
   - Gunakan `UNLOGGED TABLE` hanya untuk tabel staging/scratch sementara yang aman dibangun ulang jika server crash (jangan pernah untuk tabel `raw` yang tidak bisa di-replay).
   - Jalankan `ANALYZE <table_name>` tepat setelah setiap bulk load atau rebuild tabel mart besar agar statistik planner selalu akurat.

3. **Kontrol Memori Query Transformasi:**
   - Atur `work_mem` per sesi/role transformasi secara terukur (mis. `64MB–256MB` sesuai RAM VPS, bukan global terlalu besar) agar sort/hash join berat tidak terus-menerus spill ke disk temp maupun memicu OOM.
   - Pasang `statement_timeout` dan `lock_timeout` pada sesi transformasi agar job macet tidak menahan lock DDL berkepanjangan.

<!-- checklist -->
- [ ] Tabel fakta/raw besar (> 10 juta baris atau > 5 GB) memakai declarative `PARTITION BY RANGE` dengan ukuran partisi proporsional
- [ ] Pembaruan incremental membatasi ruang lingkup ke partisi lookback (anti full-table `UPDATE` MVCC bloat) dan menjalankan `ANALYZE` pasca bulk load
- [ ] Index analitik memilih BRIN untuk kolom waktu berurutan besar dan B-Tree hanya pada key join/filter aktual
- [ ] Sesi transformasi menetapkan `work_mem`, `statement_timeout`, dan `lock_timeout` secara eksplisit

<!-- target: ops -->

## Operasi, Maintenance & Backup PostgreSQL DWH

1. **Konfigurasi Resource & Autovacuum:**
   - Pisahkan volume disk data PostgreSQL (`PGDATA`) dengan monitoring utilisasi disk (alert Warning di 75%, Critical di 85%) dan sediakan ruang kosong minimal 30–40% untuk temp sort, WAL, serta operasi `VACUUM`/`REINDEX`.
   - Tune `shared_buffers` (~25% RAM host/container), `effective_cache_size` (~50–70% RAM), `maintenance_work_mem`, serta `autovacuum_vacuum_scale_factor` lebih agresif (mis. `0.05`) khusus pada tabel mart/staging yang sering mengalami delete/merge.
   - Jadwalkan pengecekan rutin bloat tabel/index, *long-running idle-in-transaction* sessions, serta utilisasi `pg_stat_statements`.

2. **Backup & Uji Restore:**
   - Terapkan backup harian terotomatisasi ke lokasi off-host/object storage menggunakan `pg_dump --format=custom` (untuk DWH kecil–menengah) atau `pgBackRest` / `WAL-G` (untuk DWH besar dengan PITR).
   - Pisahkan retensi backup harian/mingguan dan enkripsi file backup sebelum keluar dari VPS.
   - Jadwalkan **uji restore berkala** ke instance/container scratch minimal bulanan untuk memverifikasi integritas arsip backup dan waktu pemulihan (RTO).

<!-- checklist -->
- [ ] Parameter PostgreSQL (`shared_buffers`, `effective_cache_size`, `maintenance_work_mem`, `autovacuum`) di-tune sesuai spesifikasi RAM/CPU container DWH
- [ ] Monitoring disk `PGDATA`, bloat/dead tuples, dan query lambat (`pg_stat_statements`) aktif dengan ambang alert disk < 85%
- [ ] Backup off-host terenkripsi (`pg_dump` custom atau `pgBackRest`/`WAL-G`) berjalan terjadwal disertai uji restore berkala ke lingkungan terisolasi
