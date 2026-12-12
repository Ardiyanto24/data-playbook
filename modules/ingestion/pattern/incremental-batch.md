---
id: ingestion/pattern/incremental-batch
domain: ingestion
group: pattern
title: Incremental Batch (Watermark / Cursor / Partition)
description: Penarikan bertahap berbasis watermark timestamp, cursor ID, atau partisi tanggal dengan safety overlap, inklusivitas batas waktu, dan dukungan backfill aman
order: 51
---

## Pola Penarikan: Incremental Batch (Watermark / Cursor / Partition)

Gunakan Incremental Batch untuk tabel transaksi atau endpoint bertumbuh besar yang memiliki kolom perubahan andal (`updated_at`, monotonic `id`, atau partisi tanggal):

1. **Disiplin Batas Jendela Waktu (Anti Gap & Anti Drift):**
   - Gunakan batas interval setengah-terbuka yang deterministik: `watermark >= start_at AND watermark < end_at` (atau `>` dengan tie-breaker `(updated_at, id)` agar baris dengan timestamp identik pada batas batch tidak pernah terlewat).
   - Tetapkan `end_at` secara eksplisit di awal eksekusi dengan **safety lag** singkat (mis. `now_utc - 2 menit` bila sumber memiliki transaksi in-flight atau replication lag) agar transaksi yang sudah dimulai tetapi belum commit di sumber tidak terlewat permanen.
   - Untuk API/DB yang rawan *clock skew* atau indexing terlambat, terapkan **lookback overlap** ringan (mis. mundur 5–15 menit dari watermark sukses terakhir) disertai mekanisme write idempoten.

2. **Penyimpanan Watermark & Commit-After-Load:**
   - Kunci watermark pada kombinasi `(source, resource_group)` di penyimpanan persisten (tabel state DB/DWH, metadata store orchestrator, atau `dlt` destination state).
   - **Wajib commit watermark hanya setelah seluruh chunk dalam window berhasil ditulis dan diverifikasi di target.**
   - Nilai watermark baru diambil dari **`MAX(cursor_column)` aktual dari data yang dimuat** (atau `end_at` terkontrol bila tidak ada baris baru pada window yang sudah pasti final), bukan waktu lokal mesin saat job berakhir.

3. **Write Disposition Idempoten & Backfill Paralel:**
   - Terapkan salah satu pola tulis yang aman di-rerun:
     - **Delete-Insert by Partition** (hapus partisi tanggal terkait lalu muat ulang bersih), atau
     - **Staging + `MERGE` / `ON CONFLICT`** berbasis primary key, atau
     - **Append-Only** ke raw berpartisi `_ingested_at` dengan kontrak deduplikasi deterministik di DWH.
   - Saat menjalankan backfill historis (rentang berbulan-bulan), pecah eksekusi menjadi potongan jendela kecil (mis. per hari/minggu via parameter `--start-at`/`--end-at`) dan **jangan menimpa watermark produksi terkini** ke tanggal lampau saat backfill rentang lama selesai.

<!-- checklist -->
- [ ] Query incremental menggunakan batas waktu/cursor deterministik (dengan safety lag/overlap serta tie-breaker jika perlu) sehingga tidak ada baris terlewat di batas batch
- [ ] Watermark di-key per `(source, resource_group)`, disimpan persisten, dan hanya diperbarui setelah load window berhasil penuh
- [ ] Write disposition idempoten terhadap re-run window yang sama dan mode backfill historis tidak memundurkan watermark produksi terbaru
