---
id: consumption/addons/semantic-metric-layer
domain: consumption
group: addons
title: Semantic & Metric Layer
description: Lapisan definisi metrik tunggal (Cube, dbt Semantic Layer, atau Metric Catalog terversi) di atas Serving/DWH untuk mencegah metric drift lintas BI Tools, Data API, dan analis.
order: 40
---

## Add-On Consumption: Semantic & Metric Layer

Semantic Layer (mis. **Cube**, **dbt Semantic Layer / MetricFlow**, atau **Metric Catalog** terpusat) bertindak sebagai satu-satunya sumber kebenaran definisi metrik, dimensi, relasi join, dan agregasi agar angka KPI di Web App, Data API, BI Tools, dan laporan ad-hoc selalu 100% identik (*anti metric drift*).

### Aturan Wajib (Do)

1. **Definisi Metrik as-Code di Git:** Seluruh definisi metrik (`measures`), dimensi (`dimensions`), grain waktu, filter bisnis resmi, dan aturan agregasi (terutama *non-additive* seperti `COUNT DISTINCT`, rasio/margin, dan *semi-additive* seperti saldo akhir) wajib disimpan sebagai file konfigurasi YAML/JS berversi di Git (`consumption/semantic/` atau proyek dbt) dan melewati review PR.
2. **Satu Sumber Kebenaran Lintas Konsumen:**
   - BI Tools, Data API, dan embedded dashboard wajib mengambil definisi/query KPI inti dari Semantic Layer (via SQL API, REST/GraphQL API, atau kontrak mart ter-generate), bukan menulis ulang rumus `SUM(a) / NULLIF(SUM(b), 0)` secara terpisah di masing-masing dashboard.
   - Setiap metrik wajib mencantumkan `owner`, deskripsi bisnis, satuan/mata uang, zona waktu bisnis, dan daftar dimensi yang sah untuk di-slice (mencegah kombinasi metrik × dimensi yang salah grain).
3. **Pre-Aggregation & Cache Sinkron dengan `_synced_at`:** Jika memakai engine seperti Cube dengan pre-aggregation/cache, konfigurasikan `refresh_key` membaca langsung `MAX(last_synced_at)` dari `serving.serving_sync_status` sehingga cache otomatis segar segera setelah push Serving selesai tanpa polling berlebihan.
4. **Propagasi Keamanan & Isolasi Tenant:** Pada proyek multi-tenant, konteks `tenant_id` (security context dari JWT) wajib disuntikkan ke setiap query Semantic Layer dan menjadi bagian dari kunci partisi pre-aggregation/cache.
5. **Uji Regresi Metrik di CI:** Sertakan verifikasi parse/validasi definisi semantic model dan sanity test query metrik utama di CI agar perubahan kolom di mart tidak diam-diam mematahkan definisi metrik.

### Larangan Keras (Don't)

- **Dilarang menduplikasi rumus metrik inti di dua tempat berbeda** (mis. satu rumus di Semantic Layer dan rumus versi lain di Calculated Field BI).
- **Dilarang mengizinkan agregasi `SUM` ulang pada metrik rasio/persentase** yang sudah pra-agregasi; selalu simpan numerator & denominator terpisah di tabel Serving lalu hitung rasio pada layer semantik/query akhir.
- **Dilarang mematikan refresh key atau memakai cache statis tanpa batas waktu** pada metrik operasional.

<!-- checklist -->
- [ ] Seluruh KPI inti didefinisikan as-code di Git dalam Semantic/Metric Layer lengkap dengan owner, grain, satuan, dan aturan agregasi (termasuk metrik rasio/non-additive).
- [ ] `refresh_key` / invalidasi cache Semantic Layer terikat langsung pada `serving_sync_status` (`_synced_at`) dan menyertakan `tenant_id` pada proyek multi-tenant.
- [ ] Validasi definisi semantic model berjalan otomatis di CI untuk mencegah broken metric akibat perubahan skema mart.
