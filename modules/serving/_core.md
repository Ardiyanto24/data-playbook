---
id: serving/_core
domain: serving
group: _core
title: Standar Inti Serving Layer
description: Aturan wajib zero-downtime, quality gate non-buta, rekonsiliasi DWH-Serving, propagasi delete, instant rollback, indexing berbasis konsumen, metadata freshness, dan bulk protocol.
order: 0
---

## Standar Inti Serving Layer

Serving Layer adalah kontrak operasional antara Data Warehouse (DWH) dan konsumen hilir (App, Data API, BI). Setiap kode push, skrip migrasi, dan skema serving wajib menjaga ketersediaan baca 24/7 tanpa mengganggu query aktif.

### Aturan Wajib (Do)

1. **Zero-Downtime & Anti-Lock:** Seluruh pembaruan tabel aktif wajib menggunakan pola staging + atomic swap (`table_next` → `RENAME` atau `VIEW` swap), partisi `ATTACH`/`DETACH`, atau incremental `MERGE`/`ON CONFLICT` dalam batch terukur agar pembacaan App/BI tidak pernah kosong atau terkunci lama.
2. **Quality Gate & Trigger Non-Buta:** Push ke Serving **hanya boleh berjalan** setelah model mart DWH selesai sukses **dan** seluruh data quality test DWH lulus. Bila orchestrator terpisah, pusher wajib memverifikasi status sukses + freshness mart DWH sebelum menarik satu baris pun.
3. **Rekonsiliasi DWH ↔ Serving:** Sebelum melakukan atomic swap (atau tepat setelah batch load selesai), wajib jalankan pengecekan rekonsiliasi minimal:
   - `COUNT(*)` baris antara mart DWH dan tabel staging Serving (untuk full/partition load) atau delta window.
   - `SUM()` metrik numerik utama (mis. `gross_amount`, `net_revenue`, `quantity`) dengan toleransi `0` untuk data finansial.
   - Jika selisih melebihi batas toleransi, **batalkan swap** dan kirim alert kegagalan.
4. **Penanganan Ghost Records (Delete Propagation):** Pada mode incremental/upsert, baris yang dihapus, dibatalkan, atau hilang dari mart DWH wajib dipropagasikan ke Serving melalui kolom tombstone (`is_deleted = true`, `deleted_at`) atau rekonsiliasi penghapusan berkala agar angka di App/BI tidak membengkak.
5. **Instant Rollback 1 Siklus (`*_prev`):** Pada strategi atomic swap, pertahankan tabel versi sebelumnya dengan sufiks `*_prev` selama minimal 1 siklus push sukses agar pemulihan dapat dilakukan dalam `< 1 detik` lewat `RENAME` balik bila ditemukan anomali pasca-rilis.
6. **Consumer-Driven Indexing & `ANALYZE`:** Buat index secara eksplisit berdasarkan pola `WHERE`, `JOIN`, dan `ORDER BY` nyata dari App/BI (contoh: composite index `(tenant_id, order_date DESC)`). Wajib jalankan `ANALYZE` segera setelah bulk load atau swap selesai agar query planner memakai statistik terbaru.
7. **Freshness Metadata (`_synced_at`):** Setiap tabel serving wajib memuat kolom `_synced_at` (UTC) dan/atau memperbarui tabel metadata pusat `serving_sync_status` (`table_name`, `sync_group`, `last_synced_at`, `source_watermark`, `row_count`, `status`) dalam transaksi yang sama saat swap.
8. **Bulk Protocol Wajib:** Gunakan protokol bulk native (`COPY ... FROM STDIN`, `INSERT ... FORMAT Native/Parquet`, batch staging) untuk transfer data.

### Larangan Keras (Don't)

- **Dilarang `TRUNCATE` + `INSERT` langsung** pada tabel serving live yang sedang dibaca konsumen.
- **Dilarang cron push buta** yang memicu sync secara terjadwal tanpa mengecek keberhasilan dan status Quality Gate DWH.
- **Dilarang loop `INSERT` atau `UPDATE` baris per baris** dari Python/Node ke Serving DB.
- **Dilarang membiarkan tabel serving tanpa index** atau mengandalkan full sequential scan pada tabel > 100 ribu baris.
- **Dilarang menaruh logika bisnis baru** (rumus KPI, konversi kurs, filter bisnis kompleks) di skrip pusher; seluruh logika bisnis harus selesai di mart DWH.

### Pola Transaksi Swap & Status Metadata (Contoh PostgreSQL)

```sql
BEGIN;
  -- 1. Rekonsiliasi & index pada serving.sales_daily_next sudah selesai sebelumnya
  ANALYZE serving.sales_daily_next;

  -- 2. Swap atomik + pertahankan versi sebelumnya untuk rollback cepat
  DROP TABLE IF EXISTS serving.sales_daily_prev;
  ALTER TABLE serving.sales_daily RENAME TO sales_daily_prev;
  ALTER TABLE serving.sales_daily_next RENAME TO sales_daily;

  -- 3. Catat metadata freshness secara atomik
  INSERT INTO serving.serving_sync_status (table_name, last_synced_at, row_count, status)
  VALUES ('serving.sales_daily', NOW() AT TIME ZONE 'UTC', (SELECT COUNT(*) FROM serving.sales_daily), 'success')
  ON CONFLICT (table_name) DO UPDATE
    SET last_synced_at = EXCLUDED.last_synced_at,
        row_count      = EXCLUDED.row_count,
        status         = EXCLUDED.status;
COMMIT;
```

<!-- checklist -->
- [ ] Pembaruan tabel serving live tidak menggunakan `TRUNCATE` + `INSERT` langsung dan aman terhadap pembacaan paralel konsumen.
- [ ] Push ke Serving dipicu hanya setelah mart DWH lulus Quality Gate, lengkap dengan rekonsiliasi row count & sum metrik kunci sebelum swap.
- [ ] Penghapusan data (tombstone/reconcile) dan mekanisme rollback 1 siklus (`*_prev`) tersedia untuk pemulihan cepat.
- [ ] Index dirancang sesuai pola query konsumen, `ANALYZE` dijalankan pasca-load, dan metadata freshness `_synced_at` / `serving_sync_status` tercatat dalam UTC.
- [ ] Transfer data menggunakan protokol bulk (`COPY`/batch staging), bukan loop `INSERT` baris per baris.
