---
id: warehouse/scd/scd-type-2
domain: warehouse
group: scd
title: SCD Type 2 (Full Change History)
description: Dimensi menyimpan seluruh riwayat perubahan atribut dengan valid_from, valid_to, is_current, dan surrogate key per versi
order: 81
conflicts:
  - warehouse/scd/scd-type-1
---

## Pola Historis Dimensi: SCD Type 2 (Riwayat Perubahan Penuh)

Pada **SCD Type 2**, setiap perubahan pada atribut yang dipantau menciptakan **baris versi baru** di tabel dimensi sehingga laporan historis selalu merefleksikan kondisi atribut tepat pada saat transaksi terjadi (*point-in-time accuracy*).

1. **Kolom Wajib & Struktur Versi Dimensi:**
   Setiap tabel dimensi SCD Type 2 wajib memiliki kolom standar berikut:
   - **`<entity>_sk` (Surrogate Key unik per versi):** hash deterministik dari `(natural_key, valid_from)` (plus `tenant_id` jika multi-tenant). **Dilarang** memakai natural key mentah sebagai primary key tabel SCD Type 2.
   - **`<entity>_id` (Natural Key):** pengenal bisnis asli yang dapat muncul di banyak baris versi.
   - **`valid_from` (`TIMESTAMP` UTC, `NOT NULL`):** waktu mulai berlakunya versi atribut tersebut.
   - **`valid_to` (`TIMESTAMP` UTC, nullable atau sentinel `'9999-12-31 23:59:59+00'`):** waktu berakhirnya versi (baris aktif memakai `NULL` atau sentinel seragam di seluruh DWH — pilih 1 konvensi dan kunci di `WAREHOUSE_SPEC.md`).
   - **`is_current` (`BOOLEAN NOT NULL`):** bernilai `TRUE` untuk tepat 1 baris aktif per natural key dan `FALSE` untuk seluruh versi historis.
   - **`attribute_hash` (opsional sangat disarankan):** hash dari daftar kolom yang dipantau (*tracked columns*) untuk mendeteksi perubahan secara presisi tanpa memicu versi baru saat hanya metadata `_ingested_at` yang berubah.

2. **Pola Implementasi & Anti-Overlap:**
   - Gunakan mekanisme teruji seperti **`dbt snapshot`** (`strategy='check'` pada kolom terpantau atau `strategy='timestamp'` dengan `updated_at` andal), **`SQLMesh SCD_TYPE_2_*`**, atau pola `MERGE` transaksional dua langkah (tutup versi aktif lama dengan `valid_to = new_valid_from, is_current = FALSE` + insert versi baru).
   - Gunakan konvensi **half-open interval `[valid_from, valid_to)`** (batas bawah inklusif `>=`, batas atas eksklusif `<`) sehingga tidak ada celah (*gap*) maupun tumpang tindih (*overlap*) antar versi yang berurutan: `prev.valid_to = next.valid_from`.
   - Tentukan secara selektif kolom mana yang memicu SCD Type 2 (atribut analitik kritis seperti `customer_tier`, `product_category`, `region`); jangan ikutkan kolom noisy yang berubah tiap menit (seperti `last_login_at`) ke daftar tracked columns agar ukuran dimensi tidak meledak.

3. **Pola Point-in-Time Join dengan Tabel Fakta:**
   - Saat membangun `fct_*` atau `obt_*`, hubungkan fakta ke versi dimensi yang aktif pada waktu transaksi (`ordered_at`):
     ```sql
     left join dim_customer as c
       on f.customer_id = c.customer_id
      and f.ordered_at >= c.valid_from
      and (f.ordered_at < c.valid_to or c.valid_to is null)
     ```
   - Untuk query BI yang hanya membutuhkan kondisi saat ini (*as-is*), filter eksplisit `WHERE is_current = TRUE` atau sediakan view tipis `dim_<entity>_current` agar konsumen tidak pernah tidak sengaja melakukan fanout join.

4. **Pengujian Kualitas Wajib:**
   - Uji `unique` & `not_null` pada `<entity>_sk`.
   - Uji **single active row:** setiap `natural_key` (dan `tenant_id` jika multi-tenant) memiliki **maksimal 1 baris** dengan `is_current = TRUE`.
   - Uji **zero interval overlap:** tidak ada dua baris dengan `natural_key` sama yang rentang `[valid_from, valid_to)`-nya saling beririsan.

<!-- checklist -->
- [ ] Tabel dimensi SCD Type 2 memiliki `<entity>_sk` unik per versi, `valid_from` (UTC), `valid_to`, dan `is_current` dengan konvensi interval half-open `[valid_from, valid_to)`
- [ ] Daftar tracked columns dipilih selektif (bebas kolom noisy atau metadata teknis) agar perubahan semu tidak meledakkan jumlah versi
- [ ] Join fakta ke dimensi menggunakan point-in-time range (`event_at >= valid_from AND event_at < valid_to`) atau filter eksplisit `is_current = TRUE` untuk view as-is
- [ ] Tersedia uji otomatis yang memastikan `<entity>_sk` unik, maksimal satu baris `is_current = TRUE` per natural key, dan nol overlap rentang waktu
