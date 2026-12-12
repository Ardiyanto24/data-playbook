---
id: observability/audit-ledger/sync-status-only
domain: observability
group: audit-ledger
title: "Audit Ledger: Tabel Status Sync Serving (serving_sync_status)"
description: "Menyimpan riwayat sinkronisasi, kesegaran data, dan hasil rekonsiliasi DWH ke Serving dalam tabel ops.serving_sync_status."
order: 21
conflicts:
  - observability/audit-ledger/none
  - observability/audit-ledger/full-audit-ledger
---

<!-- target: observability -->
## Audit Ledger Ringan: `ops.serving_sync_status`
Memberi sumber kebenaran SQL tentang kapan terakhir tiap tabel/grup Serving berhasil diperbarui dan lolos rekonsiliasi:
- **Kolom Minimum:** `run_id`, `consistency_group`, `target_table`, `sync_strategy`, `status` (`SUCCESS`/`FAILED`/`ROLLED_BACK`), `rows_dwh`, `rows_serving`, `metric_checksum_diff`, `started_at_utc`, `finished_at_utc`, `error_summary`.
- **Penulisan Idempoten & Transaksi Terpisah:** tulis status `FAILED` pada koneksi/transaksi terpisah saat sync gagal agar tidak ikut ter-rollback bersama transaksi data.

<!-- checklist -->
- [ ] Tabel ops.serving_sync_status mencatat run_id, target_table, status, rows_dwh, rows_serving, dan timestamp UTC
- [ ] Pencatatan status gagal berjalan di transaksi terpisah sehingga riwayat kegagalan tidak hilang saat rollback

<!-- target: serving -->
## Integrasi Pencatatan `ops.serving_sync_status` di Serving
- Setiap loader/pusher Serving wajib memperbarui `ops.serving_sync_status` tepat setelah swap/merge berhasil atau gagal.
- Ekspos view read-only kesegaran (`serving_freshness_v1`) dari tabel ini agar App dan BI dapat menampilkan waktu pembaruan terakhir tanpa menebak.

<!-- checklist -->
- [ ] Loader Serving memperbarui ops.serving_sync_status pada setiap eksekusi sukses maupun gagal
- [ ] Informasi freshness terakhir tersedia untuk dibaca App dan BI lewat view read-only
