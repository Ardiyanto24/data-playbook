---
id: serving/store/postgres-serving
domain: serving
group: store
title: PostgreSQL Serving Store
description: Standar skema, indexing, bulk COPY, partitioning, MV CONCURRENTLY, connection pooling, dan operasional PostgreSQL sebagai Serving Store.
order: 50
provides:
  - serving-store:postgres
---

<!-- target: serving -->

## Serving Store: PostgreSQL

PostgreSQL berfungsi sebagai Serving Store relasional utama untuk aplikasi web/mobile, Data API, dan BI Tools. Fokus utamanya adalah latensi baca rendah, stabilitas lock, dan efisiensi memori index.

### Aturan Wajib (Do)

1. **Bulk Load Wajib Menggunakan `COPY`:** Selalu muat data ke tabel staging via protokol `COPY ... FROM STDIN (FORMAT binary|csv)` (mis. `psycopg` `cursor.copy()`), lalu bangun index **setelah** data selesai dimuat ke tabel `*_next` (jauh lebih cepat dan menghindari fragmentasi B-Tree).
2. **Consumer-Driven Indexing:**
   - Rancang composite B-Tree index mengikuti aturan *equality first, range/sort last* (contoh: `(tenant_id, status, order_date DESC)`).
   - Gunakan `INCLUDE (...)` (*covering index*) untuk query dashboard berfrekuensi sangat tinggi agar terjadi *Index-Only Scan*.
   - Gunakan partial index (`WHERE is_active = true`) atau BRIN index untuk kolom timestamp append-only pada tabel sangat besar.
3. **Materialized View Zero-Downtime:** Bila memakai Materialized View di schema `serving`, setiap MV **wajib** memiliki minimal satu `UNIQUE INDEX` dan hanya boleh diperbarui lewat `REFRESH MATERIALIZED VIEW CONCURRENTLY`.
4. **Statistik & Lock Guard Pasca-Load:** Wajib jalankan `ANALYZE serving.<table_name>` segera setelah bulk load/swap, dan selalu set `SET LOCAL lock_timeout = '5s'` sebelum perintah `ALTER TABLE ... RENAME` agar swap tidak menggantung seluruh antrean query konsumen.
5. **Tipe Data Ketat:** Gunakan `NUMERIC(p, s)` untuk nilai uang, `TIMESTAMPTZ` (UTC) untuk waktu, `TEXT` untuk string, dan `BIGINT`/`UUID` untuk identifier. Hindari `VARCHAR(n)` arbitrer dan `DOUBLE PRECISION` untuk metrik finansial.

### Larangan Keras (Don't)

- **Dilarang menjalankan `TRUNCATE` pada tabel live** yang sedang melayani query konsumen.
- **Dilarang membuat index sebelum bulk `COPY`** pada tabel staging kosong (`*_next`).
- **Dilarang menjalankan `REFRESH MATERIALIZED VIEW` non-concurrent** pada jam layanan aktif.
- **Dilarang membiarkan tabel staging sementara (`*_next`, `*_stage`) menggunakan WAL penuh** bila tidak direplikasi — gunakan `UNLOGGED` hanya untuk tabel staging transien (bukan tabel live).

<!-- checklist -->
- [ ] Pengisian tabel staging PostgreSQL menggunakan protokol `COPY`, dan index dibangun pasca-load diikuti `ANALYZE`.
- [ ] Setiap langkah swap DDL memasang `SET LOCAL lock_timeout` singkat agar tidak memblokir query baca konsumen.
- [ ] Setiap Materialized View di schema `serving` memiliki `UNIQUE INDEX` dan selalu diperbarui dengan `REFRESH MATERIALIZED VIEW CONCURRENTLY`.

<!-- target: ops -->

## Operasional & Tuning PostgreSQL Serving

Instance PostgreSQL Serving harus dioptimalkan untuk profil *read-heavy* dengan burst bulk write terjadwal, terlindungi di jaringan privat, dan memiliki mekanisme backup serta pooling yang stabil.

### Aturan Wajib (Do)

1. **Connection Pooler Wajib:** Pasang **PgBouncer** (mode `transaction` untuk Data API/App, mode `session` hanya bila fitur tertentu seperti prepared statements/advisory lock sesi mewajibkannya) di depan PostgreSQL Serving agar lonjakan koneksi klien tidak menghabiskan RAM server.
2. **Isolasi Jaringan & TLS:** Port `5432` PostgreSQL Serving **dilarang** di-bind ke alamat publik `0.0.0.0`. Akses hanya lewat jaringan privat/Docker internal/VPN dengan `sslmode=require` (atau `verify-full` di produksi) dan `pg_hba.conf` ketat (`scram-sha-256`).
3. **Tuning Dasar Read-Heavy & Bulk Write:**
   - Sesuaikan `shared_buffers` (~25% RAM container/VPS), `effective_cache_size` (~60–75% RAM), `work_mem` terukur (jangan terlalu besar agar tidak OOM saat banyak query paralel), dan `maintenance_work_mem` memadai untuk `CREATE INDEX`/`VACUUM`.
   - Aktifkan `pg_stat_statements` dan `log_min_duration_statement` (mis. `1000ms`) untuk mendeteksi query lambat dari App/BI.
4. **Autovacuum & Monitoring Bloat:** Pastikan `autovacuum` selalu aktif; pantau dead tuples, cache hit ratio (`> 98%` untuk hot data), connection utilization, dan kapasitas disk (`alert > 75%`).
5. **Backup & Uji Restore:** Meskipun data Serving dapat dibangun ulang dari DWH, tetap jadwalkan backup harian (`pg_dump` custom format terkompresi atau snapshot volume + PITR bila diperlukan) terutama untuk metadata, konfigurasi role, dan pemulihan cepat, serta uji restore secara berkala.

### Larangan Keras (Don't)

- **Dilarang mengekspos port `5432` PostgreSQL Serving ke internet publik** atau memakai metode autentikasi `trust`/`md5`.
- **Dilarang mematikan `autovacuum`** secara global demi mempercepat bulk load.
- **Dilarang menaruh beban ETL/DWH berat pada instance Dedicated PostgreSQL Serving** tanpa batasan resource (`mem_limit`, `cpus`).

<!-- checklist -->
- [ ] PgBouncer aktif di depan PostgreSQL Serving dan port `5432` hanya dapat diakses via jaringan privat/VPN dengan TLS + `scram-sha-256`.
- [ ] `pg_stat_statements` dan `log_min_duration_statement` aktif untuk mendeteksi query konsumen yang lambat.
- [ ] Resource tuning (`shared_buffers`, `work_mem`, `mem_limit`), pemantauan disk/autovacuum, dan jadwal backup/restore telah dikonfigurasi.
