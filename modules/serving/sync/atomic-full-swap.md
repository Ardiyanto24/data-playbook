---
id: serving/sync/atomic-full-swap
domain: serving
group: sync
title: Atomic Full Swap (Blue-Green)
description: Strategi sinkronisasi zero-downtime dengan memuat seluruh snapshot baru ke tabel staging (*_next), membangun index, rekonsiliasi, lalu melakukan RENAME/VIEW swap atomik sambil menyimpan *_prev 1 siklus.
order: 70
---

## Strategi Sync: Atomic Full Swap (Blue-Green)

Seluruh isi tabel mart dimuat ke tabel staging baru (`<table_name>_next`), dilengkapi index dan diverifikasi rekonsiliasinya, lalu ditukar secara atomik ke nama live (`<table_name>`) sambil menyimpan versi sebelumnya (`<table_name>_prev`) selama satu siklus untuk instant rollback.

### Aturan Wajib (Do)

1. **Urutan Eksekusi Wajib (6 Langkah Ketat):**
   1. Siapkan tabel staging bersih `<tbl>_next` dengan struktur identik target (`CREATE TABLE ... LIKE serving.<tbl> INCLUDING DEFAULTS INCLUDING CONSTRAINTS` — tanpa index dulu agar bulk load cepat).
   2. Bulk load seluruh baris dari mart DWH ke `<tbl>_next` (via `COPY` / `INSERT` batch besar).
   3. Bangun seluruh primary key, unique key, dan secondary index konsumen pada `<tbl>_next`, lalu jalankan `ANALYZE <tbl>_next` dan `GRANT SELECT` ke semua role konsumen.
   4. Jalankan **Rekonsiliasi DWH ↔ `<tbl>_next`** (row count + sum metrik kunci + sanity check tidak kosong `row_count > 0` bila tabel tidak boleh kosong). Bila gagal, **hentikan proses** — tabel live tetap utuh!
   5. Eksekusi swap atomik singkat dengan `lock_timeout` ketat:
      - **Table Rename Swap:** `DROP TABLE IF EXISTS <tbl>_prev; ALTER TABLE <tbl> RENAME TO <tbl>_prev; ALTER TABLE <tbl>_next RENAME TO <tbl>;` (atau `EXCHANGE TABLES` di ClickHouse).
      - **View Pointer Swap (Blue-Green):** Jika konsumen selalu membaca via `VIEW serving.<tbl>`, muat ke tabel fisik inaktif (`_blue` atau `_green`) lalu jalankan `CREATE OR REPLACE VIEW serving.<tbl> AS SELECT ... FROM serving.<tbl>_green;` (tidak memutus dependensi view lain).
   6. Perbarui `serving_sync_status` secara atomik dengan `_synced_at` UTC dan `row_count`.
2. **Instant Rollback 1 Siklus (`*_prev`):** Pertahankan `<tbl>_prev` (atau slot blue/green inaktif) minimal sampai siklus push sukses berikutnya, dan sediakan skrip/perintah rollback 1 langkah yang menukar balik `<tbl>` ↔ `<tbl>_prev` dalam `< 1 detik`.
3. **Penanganan Dependensi View:** Jika banyak `VIEW` konsumen bergantung pada tabel live di PostgreSQL, gunakan pola **View Pointer Swap (Blue-Green)** karena `ALTER TABLE RENAME` memindahkan OID tabel sehingga view lama tetap menunjuk ke tabel `*_prev`.
4. **Kapasitas Disk 2.5x:** Pastikan disk Serving DB selalu memiliki ruang bebas minimal `2.5x` ukuran tabel terbesar yang di-swap (karena live, `*_next`, dan `*_prev` hadir bersamaan pada puncak proses).

### Larangan Keras (Don't)

- **Dilarang menjalankan `TRUNCATE` lalu mengisi ulang tabel live** dengan alasan "lebih hemat disk".
- **Dilarang melakukan `ALTER TABLE RENAME` untuk tabel yang direferensikan langsung oleh view PostgreSQL** tanpa memverifikasi OID / beralih ke View Pointer Swap.
- **Dilarang melakukan swap tanpa `lock_timeout`** atau sebelum rekonsiliasi lulus 100%.

<!-- checklist -->
- [ ] Alur Atomic Full Swap menyelesaikan bulk load, pembuatan index, `GRANT SELECT`, `ANALYZE`, dan rekonsiliasi pada `<tbl>_next` sebelum swap dieksekusi.
- [ ] Swap dilakukan secara atomik dengan `lock_timeout` (menggunakan View Pointer Swap bila ada view konsumen di PostgreSQL) dan menyisakan `<tbl>_prev` untuk rollback `< 1 detik`.
- [ ] Ruang disk Serving DB diperhitungkan menampung minimal 2.5x ukuran dataset aktif saat proses swap berlangsung.
