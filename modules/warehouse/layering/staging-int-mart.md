---
id: warehouse/layering/staging-int-mart
domain: warehouse
group: layering
title: Staging -> Intermediate -> Mart
description: Pola 3 lapis analitik (Staging 1:1 per source, Intermediate untuk join & logika bisnis, Mart final siap konsumsi)
order: 21
conflicts:
  - warehouse/layering/medallion
  - warehouse/layering/two-layer-lite
---

## Arsitektur Layering Staging -> Intermediate -> Mart

Gunakan pemisahan 3 lapisan analitik di atas tabel `raw`: **`staging`** → **`intermediate`** → **`marts`**. Pola ini meminimalkan duplikasi logika pembersihan dan membuat lineage DAG tetap dangkal serta mudah dirawat.

1. **Tanggung Jawab & Konvensi Setiap Lapisan:**
   - **`staging` (`stg_<source>__<entity>`):**
     - **Rasio 1:1** dengan setiap tabel sumber di `raw`.
     - Hanya melakukan operasi ringan per sumber: rename kolom ke `snake_case`, casting tipe data eksplisit (`DECIMAL`, UTC timestamp, boolean), `NULLIF(TRIM(...), '')`, parsing JSON dasar, dan deduplikasi per sumber bila raw bersifat append-only.
     - **Dilarang** melakukan `JOIN` lintas tabel sumber atau agregasi metrik bisnis di `staging`.
     - Default materialisasi: `view` (atau `incremental` hanya jika raw sangat besar/JSON parsing berat).
   - **`intermediate` (`int_<entity>_<verb>`):**
     - Tempat seluruh logika bisnis kompleks, `JOIN` antar-staging, *pivoting*, perhitungan status komposit, alokasi biaya, dan persiapan komponen `fact`/`dim`.
     - Tidak diekspos ke konsumen akhir/BI; gunakan materialisasi `ephemeral` atau `table`/`incremental` di schema internal `intermediate`.
   - **`marts` (`fct_*`, `dim_*`, `mart_*`):**
     - Produk data final yang stabil, terdokumentasi lengkap, dan siap dikonsumsi Serving Layer / BI / Data API.
     - Membaca dari `staging` dan `intermediate`; **dilarang** membaca langsung dari `raw` melewati `staging`.
     - Default materialisasi: `table` atau `incremental`.

2. **Struktur Folder & Aturan DAG:**
   ```text
   models/
     staging/<source>/stg_<source>__<entity>.sql
     intermediate/<domain>/int_<entity>_<action>.sql
     marts/<domain>/fct_<process>.sql | dim_<entity>.sql
   ```
   - Setiap tabel `raw` hanya boleh direferensikan di **satu** model `staging` (single entry point). Perubahan nama kolom di sumber cukup diperbaiki di satu file `stg_*`.
   - Hindari rantai `intermediate` terlalu dalam (> 3 lapis `int_` beruntun); jika terlalu bercabang, evaluasi kembali pemecahan grain.

<!-- checklist -->
- [ ] Setiap tabel `raw` direferensikan tepat oleh satu model `stg_<source>__<entity>` tanpa ada model `intermediate`/`mart` yang membaca `raw` langsung
- [ ] Model `staging` hanya melakukan rename, casting, pembersihan null, dan dedup sumber tanpa `JOIN` lintas-sumber atau agregasi bisnis
- [ ] Logika bisnis kompleks dan penggabungan lintas-sumber diisolasi di `intermediate` (`int_*`) yang tidak diekspos ke konsumen akhir
- [ ] Hanya lapisan `marts` yang diekspos ke Serving/BI dengan materialisasi fisik (`table`/`incremental`) dan kontrak kolom stabil
