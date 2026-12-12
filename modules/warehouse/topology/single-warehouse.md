---
id: warehouse/topology/single-warehouse
domain: warehouse
group: topology
title: Single Warehouse (Monolithic by Layer)
description: Satu proyek dan struktur schema DWH terorganisasi berdasarkan layer saja untuk tim kecil hingga menengah
order: 40
conflicts:
  - warehouse/topology/domain-modular
---

## Topologi Single Warehouse (Terorganisasi per Layer)

Seluruh model transformasi dikelola dalam **satu proyek DWH terpadu** dengan struktur folder dan schema yang disusun berdasarkan lapisan data (*layer-first*), tanpa pemecahan sub-proyek atau batas kontrak antar-domain yang berat.

1. **Struktur Folder & Schema Sederhana:**
   - Kelompokkan model secara datar berdasarkan layer aktif (`staging/`, `intermediate/`, `marts/` atau `bronze/`, `silver/`, `gold/`), opsional dikelompokkan subfolder sumber hanya di `staging/<source>/`.
   - Gunakan pemetaan schema 1-ke-1 dengan layer (`raw`, `staging`, `intermediate`, `mart`) agar navigasi objek di DWH instan dan transparan.
   - Seluruh tim/agent berbagi satu definisi `dim_date`, seed referensi, macro/helper, dan jadwal build terpadu.

2. **Disiplin Anti-Spaghetti di Single Warehouse:**
   - Meski berada dalam satu proyek, tetap jaga **DAG asiklik satu arah** antar-layer dan batasi kedalaman dependensi agar tidak berubah menjadi *big ball of mud*.
   - Gunakan prefiks penamaan konsisten pada nama model (`fct_orders`, `fct_payments`, `dim_customers`, `mart_daily_sales`) agar pencarian file dan lineage tetap mudah dipetakan.
   - Pisahkan folder `macros/` / `utils/` untuk fungsi ulang-pakai, serta `seeds/` untuk tabel referensi bersama.

3. **Batas Skala:**
   - Ketika jumlah model melampaui ~80–100 model atau mulai ada beberapa tim domain dengan siklus rilis dan kepemilikan KPI berbeda, pertimbangkan migrasi ke topologi `domain-modular`.

<!-- checklist -->
- [ ] Seluruh model transformasi terorganisasi dalam satu proyek DWH berbasis layer tanpa duplikasi konfigurasi proyek
- [ ] Pemetaan folder ke schema DWH bersifat 1-to-1 per layer aktif dan mengikuti aliran DAG satu arah
- [ ] Tabel referensi bersama (`seeds/`) dan fungsi utilitas (`macros/`/`utils/`) ditempatkan terpusat untuk menghindari duplikasi logika
- [ ] Penamaan model memakai prefiks seragam sesuai jenis tabel (`stg_*`, `int_*`, `fct_*`, `dim_*`, `mart_*`) agar mudah ditelusuri
