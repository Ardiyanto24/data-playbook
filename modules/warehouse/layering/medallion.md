---
id: warehouse/layering/medallion
domain: warehouse
group: layering
title: Medallion Architecture (Bronze -> Silver -> Gold)
description: Pemisahan data tiga lapis (Bronze raw immutable, Silver bersih & conformed, Gold business marts/KPI)
order: 20
conflicts:
  - warehouse/layering/staging-int-mart
  - warehouse/layering/two-layer-lite
---

## Arsitektur Layering Medallion (Bronze -> Silver -> Gold)

Organisasikan seluruh schema/dataset dan folder model DWH ke dalam 3 lapisan berurutan yang ketat: **`bronze`** → **`silver`** → **`gold`**.

1. **Aturan Tegas Setiap Lapisan:**
   - **`bronze` (Raw Immutable):**
     - Menyimpan salinan mentah dari sumber/landing + kolom audit (`_ingested_at`, `_source`, `_batch_id`).
     - Dilarang mengubah nilai bisnis, melakukan join, atau menghapus histori; append/partition-load saja.
   - **`silver` (Cleaned, Deduplicated & Conformed):**
     - Sumber kebenaran tunggal (*Single Source of Truth*) tingkat entitas: casting tipe data eksplisit, UTC timestamp, `NULLIF(TRIM(...), '')`, deduplikasi deterministik, masking PII (jika kebijakan mask di transformasi), serta *conformed* entitas inti (`slv_orders`, `slv_customers`, `dim_*`, `fct_*` inti).
     - Bebas duplikasi pada grain bisnis; seluruh aturan kualitas kunci (`unique`, `not_null`, `relationships`) wajib lolos di lapisan ini.
   - **`gold` (Business Marts & Aggregations):**
     - Tabel siap konsumsi per kasus bisnis/dashboard/serving (`gld_daily_revenue`, `gld_cohort_retention`, `gld_order_summary`).
     - Hanya boleh membaca dari `silver` (atau sesama `gold` yang sudah terdefinisi jelas DAG-nya), **dilarang keras** membaca langsung dari `bronze`.

2. **Arah Dependensi & Konvensi Penamaan:**
   - Aliran data wajib **satu arah**: `bronze` → `silver` → `gold`. Dilarang menciptakan *reverse dependency* (`silver` membaca `gold`) atau *layer skipping* (`gold` membaca langsung `bronze`).
   - Pisahkan schema fisik di DWH (`bronze`, `silver`, `gold`) dan gunakan prefiks model konsisten (`brz_*` atau tabel raw sumber, `slv_*`, `gld_*`) agar lineage dan hak akses mudah diaudit.
   - Konsumen (Serving/BI/API) hanya boleh membaca dari `gold`, tidak pernah dari `bronze` atau `silver` secara langsung.

3. **Materialisasi yang Disarankan:**
   - `bronze`: tabel fisik append/partitioned atau external table atas object storage.
   - `silver`: tabel incremental (`MERGE`/`DELETE+INSERT` by partition) atau tabel terklaster untuk entitas besar.
   - `gold`: tabel fisik atau materialized view yang dioptimalkan untuk pola baca konsumen/push ke Serving.

<!-- checklist -->
- [ ] Schema dan folder model dipisah ketat menjadi tiga lapis: `bronze` (raw immutable), `silver` (cleaned/conformed), dan `gold` (business marts)
- [ ] Aliran dependensi bersifat satu arah (`bronze -> silver -> gold`) tanpa ada model `gold` yang membaca langsung dari `bronze`
- [ ] Seluruh deduplikasi, casting tipe data, dan standarisasi null/UTC diselesaikan di `silver` sebelum dipakai oleh `gold`
- [ ] Lapisan Serving/BI hanya membaca objek dari `gold`, bukan tabel internal `bronze` atau `silver`
