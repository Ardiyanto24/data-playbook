---
id: observability/audit-ledger/full-audit-ledger
domain: observability
group: audit-ledger
title: "Audit Ledger: Full Pipeline Metadata Ledger (SQL/BI Queryable)"
description: "Pencatatan terstruktur seluruh siklus data ke tabel ops.pipeline_runs, ops.dq_results, dan ops.serving_sync_status untuk audit, SLA, dan dashboard kesehatan pipeline."
order: 22
conflicts:
  - observability/audit-ledger/none
  - observability/audit-ledger/sync-status-only
---

<!-- target: observability -->
## Full Pipeline Audit Ledger (`ops.pipeline_runs`, `ops.dq_results`, `ops.serving_sync_status`)
Menyediakan rekam jejak terstruktur yang mudah di-query oleh SQL, Grafana, maupun BI untuk melacak SLA, tren durasi, dan akar masalah insiden:
- **`ops.pipeline_runs`:** `run_id`, `domain`, `pipeline_name`, `resource_group`, `window_start_utc`, `window_end_utc`, `status`, `rows_in`, `rows_out`, `rows_quarantined`, `duration_ms`, `started_at_utc`, `finished_at_utc`, `error_code`.
- **`ops.dq_results`:** `run_id`, `layer`, `model_or_table`, `check_name`, `severity`, `passed` (boolean), `observed_value`, `expected_threshold`, `checked_at_utc`.
- **`ops.serving_sync_status`:** `run_id`, `consistency_group`, `target_table`, `sync_strategy`, `status`, `rows_dwh`, `rows_serving`, `metric_checksum_diff`, `synced_at_utc`.
- **Aturan Retensi & Anti-Blocking:** jadwalkan pembersihan/partisi sesuai retensi di `OBSERVABILITY_SPEC.md`, dan tulis ledger di transaksi terpisah agar rollback data tidak menghapus bukti kegagalan.

<!-- checklist -->
- [ ] Ketiga tabel ledger (pipeline_runs, dq_results, serving_sync_status) memiliki run_id dan timestamp UTC seragam
- [ ] Penulisan status gagal ke ledger berjalan di transaksi terpisah dan kebijakan retensi partisi aktif

<!-- target: ingestion -->
## Pencatatan Ledger pada Tahap Ingestion
- Setiap selesai mengeksekusi 1 `(source, resource_group)`, tulis 1 baris ringkasan ke `ops.pipeline_runs` lengkap dengan `run_id`, window watermark, `rows_extracted`, `rows_loaded`, dan `rows_quarantined`.

<!-- checklist -->
- [ ] Setiap eksekusi resource group Ingestion mencatat 1 baris ringkasan ke ops.pipeline_runs
- [ ] Kegagalan batch Ingestion tetap tercatat status FAILED dan error_code di ops.pipeline_runs

<!-- target: warehouse -->
## Pencatatan Ledger pada Tahap Warehouse & DQ
- Catat hasil eksekusi model dan seluruh hasil test/DQ (`dbt` artifacts / SQLMesh / custom checks) ke `ops.pipeline_runs` dan `ops.dq_results` dengan `run_id` yang sama.

<!-- checklist -->
- [ ] Ringkasan eksekusi transformasi dan hasil uji kualitas DWH masuk ke ops.pipeline_runs dan ops.dq_results
- [ ] Kegagalan uji kualitas menyimpan observed_value dan expected_threshold untuk diagnosa cepat

<!-- target: serving -->
## Pencatatan Ledger pada Tahap Serving
- Perbarui `ops.serving_sync_status` (beserta hasil rekonsiliasi `rows_dwh` vs `rows_serving` dan `metric_checksum_diff`) pada setiap siklus push/swap maupun rollback.

<!-- checklist -->
- [ ] Setiap siklus push atau rollback Serving tercatat ke ops.serving_sync_status dengan run_id konsisten
- [ ] Nilai selisih rekonsiliasi tersimpan agar tren drift dapat dipantau historis
