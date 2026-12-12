---
id: orchestration/model/asset-based
domain: orchestration
group: model
title: Asset-Based Orchestration Model
description: Paradigma orkestrasi berbasis dependensi aset data (raw -> mart -> serving) dengan definisi materialisasi, partisi, dan freshness policy.
order: 21
conflicts:
  - orchestration/model/task-based-dag
  - orchestration/engine/lightweight-scheduler
---

## Paradigma Pipeline: Asset-Based (Data-Aware)

Pipeline dimodelkan berdasarkan **aset data yang dihasilkan** (`raw.orders -> silver.orders -> gold.fct_orders -> serving.order_summary`), bukan sekadar daftar skrip imperatif. Orchestrator mengetahui tabel/dataset mana yang bergantung pada aset mana dan status materialisasi terakhirnya.

### Aturan Pemodelan Aset Data
- **1 Aset = 1 Artefak Data Teridentifikasi:** setiap definisi asset wajib memetakan secara tegas ke 1 tabel, partisi, view, atau prefix file Object Storage dengan penamaan konsisten (`<layer>/<domain>/<entity>` atau key namespace seragam).
- **Deklarasi Upstream Eksplisit:** setiap aset downstream wajib mendeklarasikan `deps` / `ins` / `inlets` ke aset upstream secara terstruktur (termasuk integrasi otomatis dengan manifest `dbt` / `dlt` bila dipakai) agar graph lineage selalu sinkron dengan kode.
- **Metadata Materialisasi Wajib:** setiap kali aset selesai dimaterialisasi, emit metadata standar: `rows_affected`, `window_start`/`window_end`, `batch_id`, `duration_ms`, dan `dq_status`.
- **Asset Checks sebagai Gate:** definisikan *asset check* / quality check melekat langsung pada aset kritis; konfigurasikan agar kegagalan check memblokir materialisasi aset downstream (`blocking=True`).
- **Partisi Seragam:** aset yang terpartisi waktu (`DailyPartitions` / `HourlyPartitions`) wajib memakai zona waktu UTC dan definisi partisi yang kompatibel antar-upstream dan downstream agar backfill parsial berjalan deterministik.

### Anti-Pattern
- Membuat "fake asset" yang tidak memproduksi data apa pun hanya untuk meniru task prosedural (gunakan ops/sub-step internal bila bukan aset data).
- Menduplikasi definisi dependensi SQL `dbt` secara manual jika integrasi manifest (`dagster-dbt`, Airflow Datasets/Assets dari manifest) tersedia — rawan *drift*.

<!-- checklist -->
- [ ] Setiap aset data memiliki key/namespace konsisten yang memetakan 1-ke-1 ke tabel, partisi, atau prefix storage nyata.
- [ ] Dependensi antar-aset dideklarasikan eksplisit (atau diturunkan langsung dari manifest transformasi) dan meng-emit metadata materialisasi standar.
- [ ] Asset check / quality gate melekat pada aset utama dengan mode blocking terhadap aset downstream.
