---
id: warehouse/modeling/kimball-plus-obt
domain: warehouse
group: modeling
title: Hybrid Kimball Core + OBT Marts
description: Star Schema (fact/dim) di lapisan Core/Silver sebagai single source of truth, lalu OBT/agregasi di Mart/Gold untuk Serving dan BI
order: 32
conflicts:
  - warehouse/modeling/kimball-dimensional
  - warehouse/modeling/obt-wide
  - warehouse/modeling/data-vault
---

## Pemodelan Hybrid (Kimball Core + OBT Marts)

Gabungkan ketertiban **Kimball Star Schema** di lapisan inti (Core/Silver/Intermediate) dengan kecepatan baca **OBT & Pre-Aggregated Marts** di lapisan konsumen (Mart/Gold).

1. **Lapisan Inti — Kimball Star Schema (*Single Source of Truth*):**
   - Seluruh pembersihan, aturan bisnis inti, SCD dimensi, dan relasi entitas dibangun sekali saja dalam bentuk **`fct_*`** dan **`dim_*`** (termasuk `dim_date` dan conformed dimensions).
   - Setiap definisi KPI dan relasi kunci diuji ketat (`unique`, `not_null`, `relationships`) pada lapisan `fct_*` / `dim_*` ini.
   - Dilarang menulis logika perhitungan bisnis baru secara terpisah langsung di OBT jika logika tersebut seharusnya menjadi bagian dari entitas inti.

2. **Lapisan Konsumsi — OBT & Pre-Aggregated Marts:**
   - Bangun tabel lebar **`obt_*`** atau **`mart_*`** di lapisan teratas dengan melakukan `LEFT JOIN` dari `fct_*` ke `dim_*` (atau agregasi harian/bulanan siap pakai untuk dashboard & Serving Layer).
   - OBT hanya boleh membaca dari `fct_*` / `dim_*` inti (bukan melompat kembali ke `raw`/`staging`), sehingga perubahan definisi di `dim_*` atau `fct_*` otomatis konsisten ke seluruh OBT turunan.
   - Pisahkan penamaan tegas: `fct_*` / `dim_*` untuk lapisan inti terkelola, `obt_*` / `mart_*` untuk tabel denormalisasi konsumsi.

3. **Rekonsiliasi Core ↔ OBT:**
   - Jumlah baris `obt_*` yang ber-grain sama dengan `fct_*` sumbernya wajib **100% identik** (`COUNT(*)` dan `SUM(metrik_kunci)` cocok).
   - Untuk metrik level header yang dibawa ke OBT level detail, wajib gunakan alokasi proporsional atau sediakan `mart_*` ber-grain header terpisah.

<!-- checklist -->
- [ ] Seluruh logika bisnis inti, SCD dimensi, dan conformed dimensions dibangun terpusat pada `fct_*` dan `dim_*` sebagai single source of truth
- [ ] Tabel `obt_*` / `mart_*` di lapisan konsumsi dibangun secara eksklusif dari `fct_*` dan `dim_*`, tanpa melewati lapisan inti ke `raw`
- [ ] Nilai metrik kunci dan row count pada `obt_*` direkonsiliasi cocok terhadap tabel `fct_*` sumbernya (zero fanout)
- [ ] Penamaan objek memisahkan secara konsisten antara entitas inti (`fct_*`, `dim_*`) dan produk konsumsi (`obt_*`, `mart_*`)
