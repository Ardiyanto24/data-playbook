---
id: serving/store/clickhouse-serving
domain: serving
group: store
title: ClickHouse Serving Store
description: Standar engine MergeTree/AggregatingMergeTree, ORDER BY key, atomic EXCHANGE TABLES, proteksi mutasi, dan operasional ClickHouse sebagai Serving Store analitik sub-detik.
order: 51
provides:
  - serving-store:clickhouse
---

<!-- target: serving -->

## Serving Store: ClickHouse

ClickHouse digunakan sebagai Serving Store analitik columnar untuk agregasi sub-detik berkonkurensi tinggi (dashboard real-time, slice-and-dice multi-dimensi, dan metrik event volume besar).

### Aturan Wajib (Do)

1. **Desain `ORDER BY` (Sorting Key) Berbasis Pola Query:** Urutkan kolom pada `ORDER BY` dari kardinalitas rendah ke tinggi yang paling sering muncul di `WHERE` (contoh: `(tenant_id, event_date, category_id, user_id)`). Gunakan `PARTITION BY toYYYYMM(event_date)` untuk manajemen retensi dan *partition replace*.
2. **Gunakan Engine & Swap Native:**
   - Gunakan `MergeTree` / `ReplacingMergeTree(version_col)` untuk tabel fakta/snapshot dan `AggregatingMergeTree` + `Materialized View` untuk pra-agregasi metrik berat.
   - Untuk full-swap tanpa downtime, gunakan `EXCHANGE TABLES serving.tbl AND serving.tbl_next` (atomik).
   - Untuk update berbasis partisi, muat ke tabel staging lalu jalankan `ALTER TABLE serving.tbl REPLACE PARTITION ... FROM serving.tbl_stage`.
3. **Batch Bulk Insert Besar:** Kirim data dalam batch besar (minimal `10.000`–`100.000` baris per insert atau format `Native`/`Parquet`/`Arrow`) agar tidak memicu error *Too many parts*.
4. **Dedup Deterministik pada `ReplacingMergeTree`:** Jika memakai `ReplacingMergeTree`, baca konsumen wajib melalui `VIEW` yang menggunakan `FINAL` (pada dataset terpartisi/terukur) atau pola `argMax(col, version_col)` agar tidak pernah menampilkan baris duplikat sebelum background merge selesai.
5. **Tipe Data Optimal & Presisi:** Gunakan `Decimal(18, 2)` untuk uang, `DateTime64(3, 'UTC')` untuk timestamp, `LowCardinality(String)` untuk kolom kategorikal berulang (< 10 ribu nilai unik), dan hindari `Nullable(...)` pada kolom kunci `ORDER BY`.

### Larangan Keras (Don't)

- **Dilarang menjalankan `ALTER TABLE ... UPDATE` atau `ALTER TABLE ... DELETE` berulang kali** sebagai pola sync rutin (mutasi ClickHouse mahal, asinkron, dan menulis ulang seluruh part).
- **Dilarang mengirim `INSERT` kecil 1–10 baris per detik langsung** tanpa batching atau async insert buffer.
- **Dilarang membiarkan konsumen melakukan `SELECT *`** pada tabel lebar ClickHouse (merusak keunggulan columnar storage).

<!-- checklist -->
- [ ] Setiap tabel ClickHouse Serving memiliki `ORDER BY` berbasis filter konsumen, `PARTITION BY` terukur, dan `Decimal`/`DateTime64('UTC')` untuk uang & waktu.
- [ ] Pembaruan tabel menggunakan `EXCHANGE TABLES` atau `REPLACE PARTITION` dengan bulk batch besar (nol `ALTER UPDATE/DELETE` rutin).
- [ ] View konsumen pada tabel `ReplacingMergeTree` menangani deduplikasi secara deterministik (`FINAL` terukur atau `argMax`).

<!-- target: ops -->

## Operasional & Proteksi ClickHouse Serving

Operasional ClickHouse Serving harus mencegah OOM akibat query analitik berat, menjaga jumlah *parts* tetap sehat, dan mengamankan port native/HTTP di jaringan privat.

### Aturan Wajib (Do)

1. **Isolasi Jaringan & Autentikasi:** Port HTTP (`8123`/`8443`) dan Native TCP (`9000`/`9440`) **dilarang** dibuka ke publik. Akses hanya via jaringan privat dengan TLS dan user/role RBAC terpisah (`serving_writer` vs `*_reader`, nonaktifkan akses user `default` tanpa password).
2. **Quota & Guardrail Query Per User/Profile:** Konfigurasikan `settings profile` khusus konsumen dengan batas tegas:
   - `max_memory_usage` per query (agar 1 query liar tidak menumbangkan server).
   - `max_execution_time` (mis. `15`–`30` detik).
   - `max_result_rows` / `max_rows_to_read` sesuai kebutuhan dashboard/API.
   - `readonly = 1` pada seluruh profile konsumen.
3. **Monitoring Parts, Merge & Disk:** Pantau metrik `system.parts` (jumlah active parts per partisi), antrean `system.mutations`, penggunaan memori, dan kapasitas disk (sisakan minimal 25–30% ruang kosong agar background merge tidak gagal).
4. **Retensi Log Sistem:** Pasang `TTL` (mis. 7–30 hari) pada tabel internal `system.query_log`, `system.trace_log`, dan `system.metric_log` agar disk VPS tidak penuh diam-diam oleh log ClickHouse.
5. **Backup Terjadwal:** Gunakan `BACKUP TABLE/DATABASE` native ClickHouse ke Object Storage (S3/MinIO/GCS) atau `clickhouse-backup` terjadwal beserta verifikasi restore.

### Larangan Keras (Don't)

- **Dilarang membiarkan `system.query_log` tanpa TTL** pada server ber-disk terbatas.
- **Dilarang membiarkan konsumen memakai user `default`** atau profile tanpa `max_memory_usage` dan `max_execution_time`.

<!-- checklist -->
- [ ] Port ClickHouse (`8123`/`9000`) terisolasi di jaringan privat, user `default` terkunci, dan setiap konsumen memiliki profile `readonly = 1` dengan batas `max_memory_usage` & `max_execution_time`.
- [ ] Tabel internal `system.*_log` dikonfigurasi dengan TTL agar disk tidak penuh oleh log sistem.
- [ ] Monitoring jumlah active parts, kapasitas disk (>= 25% free), dan jadwal backup ClickHouse sudah aktif.
