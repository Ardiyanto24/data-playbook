---
id: warehouse/modeling/data-vault
domain: warehouse
group: modeling
title: Data Vault 2.0 (Hub, Link, Satellite -> Information Mart)
description: Pemodelan Data Vault 2.0 untuk auditabilitas penuh, banyak sumber paralel, dan evolusi skema independen menuju Information Mart
order: 33
conflicts:
  - warehouse/modeling/kimball-dimensional
  - warehouse/modeling/obt-wide
  - warehouse/modeling/kimball-plus-obt
---

## Pemodelan Data Vault 2.0 (Raw Vault -> Business Vault -> Information Mart)

Gunakan **Data Vault 2.0** ketika kebutuhan auditabilitas historis penuh, paralelisme banyak sistem sumber, dan isolasi perubahan skema menjadi prioritas utama.

1. **Entitas Inti Raw Vault (Insert-Only & Auditable):**
   - **Hub (`hub_<entity>`):** hanya menyimpan daftar unik business key + hash key deterministik (`hk_<entity>`), `load_date` (UTC), dan `record_source`. Dilarang menyimpan atribut deskriptif di Hub.
   - **Link (`lnk_<entity_a>_<entity_b>`):** menyimpan relasi many-to-many antar Hub lewat hash key gabungan (`hk_<link>`) + FK hash key masing-masing Hub + `load_date` + `record_source`.
   - **Satellite (`sat_<source>_<entity>`):** menyimpan seluruh atribut deskriptif ber-riwayat secara *insert-only* dengan `hk_<entity>`, `load_date`, `hashdiff` (hash seluruh kolom payload untuk mendeteksi perubahan), dan `record_source`. Baris baru hanya di-insert jika `hashdiff` berubah dari versi terakhir.
   - **Standar Hash Key & Hashdiff:** normalisasi input business key secara konsisten sebelum hashing (`UPPER(TRIM(COALESCE(CAST(col AS VARCHAR), '')))`, gunakan separator aman seperti `||`) serta simpan algoritma hash seragam (SHA-256 / MD5 128-bit sesuai standar proyek).

2. **Business Vault & Information Mart:**
   - **Dilarang** mengekspos tabel Raw Vault (`hub_*`, `lnk_*`, `sat_*`) langsung ke BI Tools, App, atau pengguna bisnis — terlalu banyak join dan sulit di-query.
   - Bangun **Business Vault** (opsional: `pit_*` Point-in-Time table, `bridge_*`, `bsat_*` untuk aturan bisnis turunan) untuk mempercepat query join historis.
   - Sajikan **Information Mart** berbentuk Star Schema (`dim_*`, `fct_*`) atau OBT (`mart_*`) di lapisan konsumen di atas Raw/Business Vault.

3. **Disiplin Operasi:**
   - Tabel Raw Vault bersifat **insert-only** (tanpa `UPDATE` destruktif pada atribut historis; jika ada koreksi bisnis, catat di Business Vault atau muat versi baru dengan `load_date` baru).
   - Pisahkan Satellite berdasarkan *rate of change* atau sistem sumber agar kolom yang jarang berubah tidak tergandakan oleh kolom yang berubah setiap menit.

<!-- checklist -->
- [ ] Raw Vault memisahkan Hub (business key), Link (relasi), dan Satellite (atribut historis + `hashdiff`) secara insert-only dengan `load_date` UTC dan `record_source`
- [ ] Fungsi normalisasi input dan algoritma pembuatan hash key / `hashdiff` terstandar seragam di seluruh model Vault
- [ ] Tabel Raw Vault (`hub_*`, `lnk_*`, `sat_*`) tidak pernah diekspos langsung ke BI/Serving melainkan melalui Information Mart (`dim_*`, `fct_*`, `mart_*`)
- [ ] Tabel `pit_*` atau `bridge_*` di Business Vault digunakan ketika join multi-satellite menjadi bottleneck performa Information Mart
