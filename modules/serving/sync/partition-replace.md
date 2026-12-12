---
id: serving/sync/partition-replace
domain: serving
group: sync
title: Partition Replace / Sliding-Window Swap
description: Pembaruan tabel fakta besar dengan membangun ulang partisi staging untuk rentang tanggal tertentu (misalnya H-7 hingga hari ini) lalu menukar partisi secara atomik.
order: 72
---

## Strategi Sync: Partition Replace / Sliding-Window Swap

Untuk tabel fakta berukuran besar (puluhan juta hingga miliaran baris) yang memiliki pembaruan mundur (*sliding window*, mis. H-3, H-7, atau bulan berjalan), sinkronisasi dilakukan dengan membangun partisi staging utuh per periode tanggal lalu menukarnya secara atomik terhadap partisi live.

### Aturan Wajib (Do)

1. **Keselarasan Kunci Partisi DWH ↔ Serving:** Kunci partisi pada tabel Serving (`PARTITION BY RANGE (event_date)` di PostgreSQL atau `PARTITION BY toYYYYMM(event_date)` di ClickHouse) wajib selaras dengan batas jendela bisnis di mart DWH sehingga setiap periode dapat diganti secara bersih tanpa menyentuh partisi lain.
2. **Alur Atomic Partition Swap (PostgreSQL):**
   - Buat tabel partisi staging `<tbl>_p_YYYYMM_next` dengan struktur & `CHECK` constraint rentang tanggal identik (agar `ATTACH PARTITION` tidak melakukan full table scan validasi).
   - Bulk `COPY` seluruh baris periode tersebut dari mart DWH ke partisi staging.
   - Buat seluruh index lokal pada partisi staging, jalankan `ANALYZE`, lalu lakukan **rekonsiliasi DWH ↔ partisi staging** (row count + sum metrik untuk periode tersebut).
   - Tukar partisi secara atomik dalam transaksi singkat dengan `SET LOCAL lock_timeout = '5s'`: `DETACH PARTITION` partisi lama (simpan sebagai `*_prev` untuk 1 siklus rollback), lalu `ATTACH PARTITION` partisi baru.
3. **Alur Atomic Partition Swap (ClickHouse):**
   - Muat seluruh data periode ke tabel staging dengan struktur & `ORDER BY` identik.
   - Verifikasi rekonsiliasi, lalu jalankan `ALTER TABLE serving.<tbl> REPLACE PARTITION '<part_id>' FROM serving.<tbl>_stage`.
4. **Anti-Ghost Record Otomatis per Partisi:** Karena seluruh isi partisi dibangun ulang secara utuh dari mart DWH, baris yang dihapus/dibatalkan di dalam jendela partisi tersebut otomatis bersih tanpa memerlukan logika tombstone tambahan.
5. **Backfill Paralel & Deterministik:** Skrip pusher wajib menerima daftar rentang partisi (`--partition-from YYYY-MM-DD --partition-to YYYY-MM-DD`) agar backfill historis dapat dijalankan per partisi secara idempoten.

### Larangan Keras (Don't)

- **Dilarang memakai `DELETE FROM serving.<tbl> WHERE event_date BETWEEN ...` diikuti `INSERT`** pada tabel berpartisi besar (merusak manfaat partition swap dan memicu bloat masif).
- **Dilarang menjalankan `ATTACH PARTITION` di PostgreSQL tanpa `CHECK` constraint rentang tanggal yang sudah tervalidasi terlebih dahulu** pada tabel staging (memicu *ACCESS EXCLUSIVE LOCK* sambil memindai seluruh partisi).
- **Dilarang menukar partisi dengan jumlah baris `0`** kecuali diverifikasi memang tidak ada transaksi pada periode tersebut (mencegah partisi live terhapus akibat bug hulu).

<!-- checklist -->
- [ ] Pembaruan rentang tanggal/sliding-window dilakukan lewat pembuatan partisi staging, index lokal, rekonsiliasi periode, dan atomic `DETACH`/`ATTACH` (atau `REPLACE PARTITION`).
- [ ] Pada PostgreSQL, tabel partisi staging memiliki `CHECK` constraint rentang tanggal eksplisit dan swap memakai `SET LOCAL lock_timeout`.
- [ ] Partisi lama dipertahankan (`*_prev`) selama 1 siklus untuk rollback cepat dan CLI mendukung parameter backfill per partisi secara idempoten.
