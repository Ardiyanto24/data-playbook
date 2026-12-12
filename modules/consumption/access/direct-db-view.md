---
id: consumption/access/direct-db-view
domain: consumption
group: access
title: Direct Read-Only DB View Access
description: Akses langsung read-only ke Serving DB melalui curated schema/view (serving.*/bi.*) dengan dedicated role, batas timeout/koneksi, dan isolasi jaringan privat.
order: 10
---

<!-- target: consumption -->

## Jalur Akses: Direct Read-Only DB View

Konsumen (BI Tools di jaringan privat, internal dashboard, atau aplikasi internal terpercaya) membaca langsung dari Serving DB secara **read-only** melalui lapisan `VIEW` kontrak pada schema khusus (`serving` atau `bi`).

### Aturan Wajib (Do)

1. **Baca Eksklusif Lewat Curated View:** Aplikasi dan BI Tools hanya boleh melakukan `SELECT` pada view kontrak yang dipublikasikan (mis. `serving.v_sales_daily_v1`, `bi.v_revenue_summary_v1`), **bukan** langsung ke tabel fisik di belakangnya agar perubahan struktur fisik/swap blue-green tidak pernah memutus query klien.
2. **Koneksi Read-Only + Pool Terukur:**
   - Gunakan connection string read-only dengan dedicated role (`bi_reader` / `app_reader`) dan `default_transaction_read_only = on`.
   - Pada aplikasi internal yang terhubung langsung, gunakan connection pool dengan `max_open_conns`, `max_idle_conns`, dan `conn_max_lifetime` terbatas (lewat PgBouncer bila tersedia).
3. **Wajib Parameterized Query & Filter Ter-Index:** Seluruh query dari aplikasi wajib menggunakan prepared/parameterized query (anti SQL injection), menyertakan filter tanggal atau kunci partisi default, dan membatasi jumlah baris (`LIMIT`).
4. **Kolom Eksplisit (Anti `SELECT *`):** Kode aplikasi dan query tersimpan di BI wajib menyebutkan nama kolom secara eksplisit agar penambahan kolom additive di masa depan tidak merusak mapping posisi kolom klien.
5. **Ekspos View Freshness:** Sediakan dan baca view `serving.v_sync_status` agar halaman aplikasi dan header dashboard BI menampilkan stempel waktu pembaruan terakhir (`last_synced_at`).

### Larangan Keras (Don't)

- **Dilarang menaruh kredensial `serving_writer` atau superuser** pada konfigurasi BI Tool maupun backend aplikasi.
- **Dilarang menulis query ad-hoc multi-join berat terhadap tabel mentah** dari backend aplikasi; bila pola query dibutuhkan berulang, materialisasikan sebagai tabel/view baru di mart DWH + Serving.
- **Dilarang merakit string SQL dengan konkatenasi input pengguna** (rentan SQL Injection).

<!-- checklist -->
- [ ] Seluruh query App/BI hanya membaca dari view kontrak di schema `serving`/`bi` dengan daftar kolom eksplisit (tanpa `SELECT *` dan tanpa akses tabel fisik swap).
- [ ] Koneksi konsumen menggunakan dedicated role read-only (`default_transaction_read_only = on`), parameterized query, dan batas connection pool terukur.
- [ ] Status freshness dari `serving.v_sync_status` / `_synced_at` dibaca dan ditampilkan kepada pengguna akhir.

<!-- target: serving -->

## Kontrak View Serving untuk Direct DB Access

Agar pola Direct Read-Only View tetap zero-downtime dan tahan terhadap perubahan fisik tabel, Serving Layer wajib membungkus tabel fisik di balik view kontrak yang stabil.

### Aturan Wajib (Do)

1. **Pemisahan Schema Internal vs Publik:** Simpan tabel fisik hasil swap (`_blue`, `_green`, `*_next`, `*_prev`) di schema internal `serving_internal` (atau tabel non-granted), lalu ekspos hanya `VIEW` berkolom eksplisit di schema `serving` / `bi` yang diberi `GRANT SELECT` ke role konsumen.
2. **View Berkolom Eksplisit & Berversi:** Definisikan `CREATE OR REPLACE VIEW serving.v_sales_daily_v1 AS SELECT order_date, tenant_id, net_revenue, _synced_at FROM serving_internal.sales_daily_blue;` — **dilarang** menulis `SELECT *` di definisi `VIEW` (agar skema kontrak terkunci deterministik).
3. **Swap Tanpa Memutus Dependensi View:** Saat memperbarui data via Full Swap, arahkan `CREATE OR REPLACE VIEW` ke slot fisik baru (`_blue` ↔ `_green`) dalam satu transaksi atomik sehingga konsumen yang mengakses view tidak pernah mengalami error `relation does not exist`.
4. **Security Barrier untuk View Terfilter:** Jika view menyaring baris sensitif atau soft-delete (`WHERE NOT is_deleted`), tambahkan opsi `WITH (security_barrier = true)` (PostgreSQL) agar optimizer tidak membocorkan baris terfilter melalui fungsi berbiaya rendah.

### Larangan Keras (Don't)

- **Dilarang memberikan `GRANT SELECT` pada tabel fisik `serving_internal.*`** kepada role `bi_reader` atau `app_reader`.
- **Dilarang mendefinisikan view kontrak dengan `SELECT *`** dari tabel fisik.

<!-- checklist -->
- [ ] Tabel fisik hasil swap diisolasi di schema internal (`serving_internal`), sementara role konsumen hanya mendapat `GRANT SELECT` pada `VIEW` kontrak di schema `serving`/`bi`.
- [ ] Definisi setiap `VIEW` kontrak mencantumkan daftar kolom eksplisit (nol `SELECT *`) dan menggunakan blue-green view swap agar bebas downtime.
- [ ] View yang memfilter baris sensitif/soft-delete menggunakan `WITH (security_barrier = true)`.
