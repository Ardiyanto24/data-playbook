---
id: warehouse/engine/bigquery
domain: warehouse
group: engine
title: Google BigQuery (Cloud Serverless)
description: Cloud DWH serverless BigQuery dengan wajib partition filter, clustering, anti SELECT *, maximum_bytes_billed, serta snapshot dan lifecycle ops
order: 53
provides:
  - dwh:bigquery
  - dwh:sql
  - dwh:cloud
conflicts:
  - warehouse/engine/postgres-dwh
  - warehouse/engine/duckdb
  - warehouse/engine/clickhouse
  - warehouse/engine/snowflake
  - warehouse/engine/open-lakehouse
---

<!-- target: warehouse -->

## Storage Engine: Google BigQuery (Cloud Serverless)

Pada BigQuery (terutama model on-demand per-TB scanned), setiap byte yang dipindai langsung menjadi biaya uang. Disiplin desain tabel dan penulisan SQL wajib mengutamakan *pruning* dan efisiensi scan.

1. **Partitioning & Clustering Wajib:**
   - Setiap tabel raw/fact/mart berukuran > 1 GB wajib dipartisi (`PARTITION BY DATE(ordered_at)` atau kolom `order_date`) dan aktifkan **`require_partition_filter = true`** pada tabel besar agar query tanpa filter tanggal otomatis ditolak sebelum memindai seluruh histori.
   - Tambahkan **`CLUSTER BY`** (maksimal 4 kolom, urut dari kolom filter kesetaraan paling sering dipakai: mis. `tenant_id, channel_code, customer_id`) untuk memangkas blok yang dibaca di dalam partisi.
   - Gunakan `TIMESTAMP` (UTC) untuk waktu event dan `NUMERIC` / `BIGNUMERIC` untuk seluruh nilai uang.

2. **Anti-Scan-Explosion & SQL Hygiene BigQuery:**
   - **Dilarang keras `SELECT *`** pada tabel besar — bahkan `SELECT * LIMIT 10` tetap memindai seluruh kolom pada partisi yang dibaca (di BigQuery, `LIMIT` tidak mengurangi biaya scan). Selalu sebutkan kolom spesifik yang dibutuhkan.
   - Untuk model incremental, gunakan strategi **`insert_overwrite`** berbasis daftar partisi dinamis (hanya menimpa partisi yang berubah) atau `MERGE` yang membatasi `ON target.order_date >= ...` sehingga BigQuery memangkas partisi target (*partition pruning*).
   - Hindari membungkus kolom partisi di dalam fungsi pada klausa `WHERE` (mis. `WHERE FORMAT_DATE('%Y-%m', order_date) = '2026-01'` merusak partition pruning; gunakan `WHERE order_date >= '2026-01-01' AND order_date < '2026-02-01'`).
   - Manfaatkan tipe `STRUCT` / `ARRAY` hanya bila benar-benar terstruktur di raw/staging; ratakan (`UNNEST`) secara terkontrol di lapisan bersih dengan proteksi anti-fanout.

3. **Dry-Run & Guardrail Biaya Query:**
   - Terapkan `maximum_bytes_billed` pada profil eksekusi dev, CI, ad-hoc analyst, dan transformasi agar satu query salah tidak memindai puluhan TB tanpa sengaja.

<!-- checklist -->
- [ ] Tabel besar (> 1 GB) dipartisi berdasarkan tanggal dengan `require_partition_filter = true` serta `CLUSTER BY` hingga 4 kolom filter utama
- [ ] Tidak ada `SELECT *` maupun fungsi pembungkus pada kolom partisi di klausa `WHERE` yang merusak partition pruning
- [ ] Model incremental membatasi partisi target (`insert_overwrite` atau `MERGE` dengan filter partisi eksplisit) dan menggunakan `NUMERIC`/`BIGNUMERIC` untuk uang
- [ ] Profil eksekusi dev, CI, dan transformasi menetapkan batas `maximum_bytes_billed` yang terukur

<!-- target: ops -->

## Operasi, Cost Guardrail & Backup BigQuery

1. **Kontrol Biaya, Quotas & Isolasi Dataset:**
   - Pisahkan project atau dataset berdasarkan environment (`raw_dev`, `mart_dev` vs `raw_prod`, `mart_prod`) dan pasang **default table expiration** (mis. 7–14 hari) pada dataset `dev`/`ci` agar tabel scratch tidak menumpuk biaya storage.
   - Pasang **Custom Cost Quotas** (daily bytes scanned limit per user/project), label job (`labels: {env, domain, tool}`) untuk atribusi biaya di `INFORMATION_SCHEMA.JOBS`, serta Budget Alert GCP (50%, 80%, 100%).
   - Evaluasi penggunaan **Physical Storage Billing** vs Logical Billing serta *long-term storage* (otomatis diskon 50% untuk partisi yang tidak dimodifikasi > 90 hari — hindari rebuild full-refresh tidak perlu yang me-reset umur partisi).

2. **Time Travel, Table Snapshots & DR:**
   - Atur **Time Travel window** (default 7 hari, minimal 2–7 hari sesuai kebutuhan pemulihan cepat) dan pahami bahwa *Fail-Safe* (7 hari tambahan) tidak dapat di-query mandiri.
   - Untuk tabel `raw` dan `mart` kritis yang perlu retensi pemulihan > 7 hari, jadwalkan **BigQuery Table Snapshots** (zero-copy, hanya menagih delta perubahan) atau export periodik ke bucket GCS ber-versioning di region terpisah.
   - Gunakan Service Account ber-IAM *least privilege* (pisah role `bigquery.dataViewer` untuk konsumsi vs `bigquery.dataEditor`/`jobUser` untuk transformasi); dilarang membagikan key JSON jangka panjang jika Workload Identity tersedia.

<!-- checklist -->
- [ ] Dataset `dev`/`ci` memiliki default table expiration, job diberi label atribusi biaya, dan custom quota + budget alert GCP aktif
- [ ] Strategi storage memperhatikan umur long-term storage (hindari full-refresh rutin yang me-reset timer 90 hari)
- [ ] Time Travel window terkonfigurasi dan tabel kritis memiliki jadwal Table Snapshots atau export arsip GCS untuk pemulihan > 7 hari
