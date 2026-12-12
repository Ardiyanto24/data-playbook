---
id: serving/sync/incremental-upsert
domain: serving
group: sync
title: Incremental Upsert / Merge
description: Sinkronisasi inkremental melalui tabel staging sementara lalu MERGE / ON CONFLICT ber-batch kecil dengan propagasi delete (tombstone) dan penanganan late-arriving data.
order: 71
---

## Strategi Sync: Incremental Upsert / Merge

Hanya baris baru atau yang berubah sejak watermark terakhir (termasuk jendela lookback untuk *late-arriving data*) yang didorong dari mart DWH ke tabel staging sementara di Serving DB, lalu digabungkan ke tabel live melalui `MERGE` atau `INSERT ... ON CONFLICT DO UPDATE`.

### Aturan Wajib (Do)

1. **Primary / Natural Unique Key Deterministik:** Tabel target wajib memiliki `PRIMARY KEY` atau `UNIQUE INDEX` permanen pada kunci grain bisnis. Data delta di tabel staging wajib dideduplikasi sebelum `MERGE`/`ON CONFLICT` agar tidak gagal dengan error duplikat kunci dalam satu batch.
2. **Staging + Batch Merge Terkendali:**
   - Muat delta dari DWH ke tabel staging transien (`serving.<tbl>_stage`) menggunakan protokol bulk (`COPY`).
   - Jalankan `INSERT INTO serving.<tbl> SELECT ... FROM serving.<tbl>_stage ON CONFLICT (pk) DO UPDATE SET ... WHERE serving.<tbl>._row_hash IS DISTINCT FROM EXCLUDED._row_hash` (tambahkan klausa `WHERE ... IS DISTINCT FROM` agar baris yang tidak berubah tidak ditulis ulang dan tidak memicu bloat WAL/dead tuples).
   - Untuk delta besar (> 500 ribu baris), pecah proses merge ke dalam chunk batch (mis. `50.000`–`100.000` baris per transaksi) agar lock baris tetap singkat.
3. **Wajib Tangani Ghost Records (Delete Propagation):**
   - Jika baris dihapus atau dibatalkan di sumber/DWH, propagasikan melalui kolom soft-delete (`is_deleted = true`, `deleted_at`) di mart dan upsert ke Serving (view konsumen memfilter `WHERE NOT is_deleted`), **atau**
   - Jalankan job rekonsiliasi berkala (harian/mingguan) yang membandingkan set primary key dalam jendela aktif antara DWH dan Serving untuk menghapus/menandai *ghost records*.
4. **Lookback Window untuk Late-Arriving Data:** Gunakan parameter window eksplisit (`watermark - lookback_interval`) saat menarik delta dari mart DWH agar update terlambat tidak pernah terlewat, dan pastikan operasi 100% idempoten saat window yang sama dijalankan ulang.
5. **Rekonsiliasi & Statistik Pasca-Merge:** Verifikasi jumlah baris terpengaruh + agregasi metrik pada jendela waktu yang diperbarui terhadap mart DWH, perbarui `_synced_at` dan watermark di `serving_sync_status`, lalu jalankan `ANALYZE` bila volume perubahan signifikan.

### Larangan Keras (Don't)

- **Dilarang menjalankan `ON CONFLICT DO UPDATE` tanpa memeriksa apakah nilai benar-benar berubah** (`IS DISTINCT FROM`) pada tabel besar ber-frekuensi tinggi (memicu write amplification dan bloat berat).
- **Dilarang membiarkan incremental upsert berjalan selamanya tanpa mekanisme delete propagation / rekonsiliasi** terhadap mart DWH.
- **Dilarang menggeser watermark di `serving_sync_status` sebelum transaksi `MERGE` commit sukses**.

<!-- checklist -->
- [ ] Delta dimuat bulk ke tabel staging sementara lalu di-upsert (`MERGE`/`ON CONFLICT`) dengan dedup kunci dan kondisi `IS DISTINCT FROM` untuk mencegah bloat.
- [ ] Mekanisme propagasi penghapusan data (*tombstone* `is_deleted` atau rekonsiliasi berkala) terimplementasi agar tidak muncul *ghost records*.
- [ ] Watermark diperbarui hanya setelah transaksi upsert + rekonsiliasi jendela sukses, dan aman di-rerun secara idempoten dengan lookback window.
