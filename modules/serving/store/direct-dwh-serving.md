---
id: serving/store/direct-dwh-serving
domain: serving
group: store
title: Direct DWH Serving
description: Menyajikan mart DWH langsung ke konsumen BI/Analytics melalui curated views/marts pada BigQuery, Snowflake, DuckDB, atau Open Lakehouse dengan guardrail biaya dan performa.
order: 53
provides:
  - serving-store:direct-dwh
---

## Serving Store: Direct DWH Serving

Konsumen (terutama BI Tools, Data Science, atau internal analytics) membaca langsung dari engine DWH/Lakehouse (BigQuery, Snowflake, DuckDB/MotherDuck, atau Iceberg/Delta) melalui lapisan view/mart terkurasi tanpa menyalin data ke database transaksional terpisah.

### Aturan Wajib (Do)

1. **Lapisan Curated View / Dataset Terpisah:** Buat dataset/schema khusus `serving` (mis. `serving_prod` di BigQuery/Snowflake) berisi **Authorized Views** atau tabel mart final ter-materialisasi. Cabut seluruh izin konsumen dari dataset `raw`, `staging`, dan `intermediate`.
2. **Materialisasi Wajib untuk Dashboard Berkonkurensi Tinggi:** Jangan sajikan view berantai (*nested views*) yang melakukan join berat jutaan baris setiap kali pengguna membuka dashboard. Materialisasikan hasil akhir menjadi tabel fisik berpartisi + ter-cluster (atau *BI Engine / Materialized View*) sehingga biaya scan dan latensi stabil.
3. **Partition Filter & Clustering Wajib:**
   - Pada BigQuery, aktifkan `require_partition_filter = true` pada tabel fakta besar dan konfigurasikan `CLUSTER BY` mengikuti kolom filter utama konsumen (`tenant_id`, `category`, `status`).
   - Pada Snowflake, pisahkan **Virtual Warehouse khusus BI/Serving** (`BI_WH`, `AUTO_SUSPEND = 60`, `STATEMENT_TIMEOUT_IN_SECONDS`) agar query BI tidak berebut compute dengan warehouse transformasi (`TRANSFORM_WH`).
4. **Guardrail Biaya & Slot Query:** Tetapkan batas `maximum_bytes_billed` / custom quota harian per user/project (BigQuery) atau Resource Monitor (Snowflake) agar satu query ad-hoc salah tulis tidak memicu tagihan ekstrem.
5. **Metadata Freshness Terbaca Konsumen:** Ekspos tabel/view `serving.serving_sync_status` atau kolom `_synced_at` pada setiap tabel mart agar BI Tools dan pengguna tahu persis kapan refresh terakhir selesai sukses.

### Larangan Keras (Don't)

- **Dilarang menggunakan Direct DWH Serving untuk query OLTP/Web App ber-QPS tinggi** (ratusan request point-lookup per detik) yang tidak cocok dengan model biaya dan latensi DWH analitik.
- **Dilarang menumpuk `VIEW` di atas `VIEW` berulang kali** hingga memicu full table scan mahal setiap dashboard di-refresh.
- **Dilarang menyatukan Virtual Warehouse / quota komputasi konsumen** dengan pipeline transformasi DWH.

<!-- checklist -->
- [ ] Konsumen hanya mengakses dataset/schema `serving` (Authorized Views / mart ter-materialisasi) tanpa akses ke `raw`/`staging`.
- [ ] Tabel fakta besar memiliki partisi wajib (`require_partition_filter` bila didukung) dan clustering sesuai pola filter konsumen.
- [ ] Isolasi compute dan batas biaya/timeout (`maximum_bytes_billed`, Resource Monitor, atau BI Virtual Warehouse terpisah) aktif untuk seluruh konsumen.
