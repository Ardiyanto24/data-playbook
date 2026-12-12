---
id: warehouse/engine/clickhouse
domain: warehouse
group: engine
title: ClickHouse (Self-Hosted VPS / Cloud)
description: Engine OLAP columnar ClickHouse dengan desain MergeTree/ORDER BY key, batch insert besar, anti-mutation, serta backup dan manajemen part/disk
order: 52
provides:
  - dwh:clickhouse
  - dwh:sql
  - dwh:vps
conflicts:
  - warehouse/engine/postgres-dwh
  - warehouse/engine/duckdb
  - warehouse/engine/bigquery
  - warehouse/engine/snowflake
  - warehouse/engine/open-lakehouse
---

<!-- target: warehouse -->

## Storage Engine: ClickHouse (OLAP Columnar)

ClickHouse dioptimalkan untuk batch insert besar dan agregasi columnar ultra-cepat, tetapi sangat sensitif terhadap pola `UPDATE`/`DELETE` gaya OLTP dan pemilihan `ORDER BY` key.

1. **Pemilihan Table Engine & Desain `ORDER BY` / `PARTITION BY`:**
   - Gunakan **`MergeTree`** untuk tabel event/fakta append-only dan **`ReplacingMergeTree(ver_col)`** untuk entitas yang dapat diperbarui (wajib tentukan kolom versi monotonik seperti `updated_at` atau `_ingested_at`).
   - **Peringatan `ReplacingMergeTree`:** deduplikasi hanya terjadi secara asinkron saat background merge. Query baca di lapisan transformasi/konsumsi wajib menggunakan **`FINAL`** (hanya jika ukuran part terkendali) atau pola deduplikasi deterministik `argMax(col, ver_col) GROUP BY key` / `ROW_NUMBER()` agar tidak pernah membaca baris ganda.
   - Rancang **`ORDER BY` (Sorting Key)** dari kolom filter ber-kardinalitas **rendah → tinggi** sesuai pola `WHERE` utama (mis. `ORDER BY (tenant_id, order_date, order_id)` atau `(channel_code, toDate(ordered_at), order_id)`).
   - Jaga **`PARTITION BY`** tetap kasar (bulanan `toYYYYMM(order_date)`); hindari partisi terlalu granular (per jam/per tenant dengan ribuan nilai) yang memicu error `Too many parts`.

2. **Pola Insert, Anti-Mutation & Tipe Data:**
   - **Batch Insert Besar:** kirim minimal ribuan hingga ratusan ribu baris per batch `INSERT`; dilarang melakukan `INSERT` 1 baris per request dari loop aplikasi (memicu lonjakan jumlah parts dan kehabisan file descriptor).
   - **Anti `ALTER TABLE ... UPDATE/DELETE`:** hindari menjalankan mutation sinkron/berulang untuk koreksi data. Untuk backfill atau pembaruan window, gunakan **`ALTER TABLE ... REPLACE PARTITION`** dari tabel staging sementara atau rebuild atomic via **`EXCHANGE TABLES`**.
   - Hindari membungkus kolom ber-kardinalitas tinggi/key utama dengan `Nullable(...)` secara tidak perlu (menambah overhead penyimpanan dan mencegah penggunaan di primary key); gunakan default eksplisit atau `LowCardinality(String)` untuk kode kategori/status berulang (< 10.000 nilai unik).
   - Gunakan `Decimal(18, 2)` / `Decimal64(2)` / `Int64` minor-unit untuk uang dan `DateTime64(3, 'UTC')` untuk timestamp UTC.

<!-- checklist -->
- [ ] Setiap tabel `MergeTree` menetapkan `PARTITION BY` kasar (bulanan) dan `ORDER BY` dari kardinalitas rendah ke tinggi sesuai pola filter utama
- [ ] Query yang membaca `ReplacingMergeTree` menangani duplikasi sebelum merge secara deterministik (`argMax`/`ROW_NUMBER`/terukur `FINAL`)
- [ ] Tidak ada `INSERT` satuan berfrekuensi tinggi maupun `ALTER TABLE ... UPDATE/DELETE` rutin; rebuild memakai `REPLACE PARTITION` atau `EXCHANGE TABLES`
- [ ] Kolom kategori berulang memakai `LowCardinality(String)`, nilai uang memakai `Decimal`/`Int64`, dan timestamp memakai `DateTime64(..., 'UTC')`

<!-- target: ops -->

## Operasi, Maintenance & Backup ClickHouse

1. **Batas Resource, Part & Log Internal:**
   - Batasi memori server (`max_server_memory_usage_to_ram_ratio`, mis. `0.75–0.8`) dan memori per query (`max_memory_usage`) agar ClickHouse tidak memicu OOM-killer pada VPS yang berbagi layanan.
   - Wajib pasang **TTL retensi** pada tabel sistem internal ClickHouse (`system.query_log`, `system.trace_log`, `system.metric_log`, `system.part_log`, mis. `TTL event_date + INTERVAL 14 DAY`) karena tabel sistem ini sering diam-diam memenuhi disk VPS hingga 100%.
   - Pantau metrik `system.parts` (jumlah active parts per partisi, waspada jika > 100), `system.mutations` (mutation macet), dan utilisasi disk (alert Warning 75%, Critical 85%).

2. **Backup & Disaster Recovery:**
   - Gunakan **`clickhouse-backup`** atau perintah native **`BACKUP DATABASE/TABLE ... TO S3(...)`** (mendukung backup penuh + incremental) secara terjadwal ke object storage off-host.
   - Dilarang mem-backup direktori `/var/lib/clickhouse` mentah saat proses merge berjalan tanpa mekanisme freeze part.
   - Uji restore ke instance ClickHouse terisolasi secara berkala untuk memverifikasi kelengkapan DDL, part data, dan waktu pemulihan.

<!-- checklist -->
- [ ] Batas memori server (`max_server_memory_usage_to_ram_ratio`) dan per query (`max_memory_usage`) dikonfigurasi tegas sesuai kapasitas VPS
- [ ] TTL retensi aktif pada seluruh tabel `system.*_log` agar log internal ClickHouse tidak memenuhi disk
- [ ] Backup terjadwal ke object storage menggunakan `BACKUP ... TO S3` atau `clickhouse-backup` beserta uji restore berkala
