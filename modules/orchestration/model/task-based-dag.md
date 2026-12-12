---
id: orchestration/model/task-based-dag
domain: orchestration
group: model
title: Task-Based DAG Model
description: Paradigma orkestrasi berbasis urutan tugas eksplisit (extract -> transform -> test -> push_serving) dengan granularitas atomik dan batas tanggung jawab tegas.
order: 20
conflicts:
  - orchestration/model/asset-based
---

## Paradigma Pipeline: Task-Based DAG

Pipeline dimodelkan sebagai Directed Acyclic Graph (DAG) dari unit kerja atomik (`extract -> load_raw -> transform -> quality_gate -> push_serving`).

### Aturan Desain DAG & Granularitas Task
- **Atomik & Single Responsibility:** 1 task melakukan 1 langkah yang dapat di-retry secara independen (mis. `extract_orders` terpisah dari `dbt_run_mart` dan `push_serving_orders`). Hindari 1 monolith task raksasa yang mencampur extract, transform, dan push sekaligus.
- **Anti Over-Fragmentation:** sebaliknya, jangan memecah 100 model SQL kecil yang saling bergantung erat menjadi 100 task orchestrator terpisah bila `dbt build --select tag:hourly` sudah dapat mengelola DAG internal SQL dengan lebih cepat dan hemat overhead scheduling.
- **Pemisahan DAG Berdasarkan Cadence & Domain:** buat DAG terpisah untuk tiap jadwal (*cadence*) atau domain independen (mis. `dag_ingest_orders_15m`, `dag_dwh_daily_core`, `dag_settlement_resync_daily`) agar kegagalan 1 domain tidak memblokir domain lain.
- **Explicit Dependency & Trigger Rules:**
  - Definisikan dependensi secara eksplisit (`extract >> transform >> test >> push_serving`).
  - Gunakan trigger rule default `all_success` untuk jalur data utama; hanya gunakan `all_done` atau `one_failed` untuk task pembersihan resource atau notifikasi alert.
- **Idempotency per Task:** setiap task harus aman dijalankan ulang (`Clear & Re-run` / retry) pada `logical_date` yang sama tanpa bergantung pada state file lokal dari task sebelumnya (gunakan landing storage/tabel DWH sebagai kontrak antar-task).

<!-- checklist -->
- [ ] Setiap task bersifat atomik, idempoten, dan tidak bergantung pada file lokal sementara dari task lain di node berbeda.
- [ ] DAG dipecah berdasarkan cadence dan domain independen dengan alur eksplisit `extract -> transform -> quality_gate -> push_serving`.
- [ ] Jalur data utama menggunakan trigger rule strict (`all_success`) sehingga kegagalan upstream selalu menghentikan downstream.
