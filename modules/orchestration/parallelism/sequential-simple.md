---
id: orchestration/parallelism/sequential-simple
domain: orchestration
group: parallelism
title: Sequential & Simple Batch Execution
description: Eksekusi task secara sekuensial atau batch kecil berurutan yang aman untuk sumber dengan rate-limit ketat serta host VPS berkapasitas terbatas.
order: 50
conflicts:
  - orchestration/parallelism/dynamic-fanout-partitioned
---

## Pola Parallelism & Backfill: Sequential / Simple Batch

Task dijalankan secara berurutan (atau dengan tingkat konkurensi sangat rendah dan statis) agar konsumsi RAM/CPU terprediksi dan tidak melanggar batas rate-limit API/OLTP sumber.

### Aturan Eksekusi Sekuensial & Backfill Aman
- **Urutan Jelas & Tanpa Ledakan Proses:** jalankan daftar sumber/tabel secara berurutan di dalam pipeline atau batasi konkurensi global sangat rendah (`max_active_tasks=2..4`).
- **Isolasi Kegagalan per Item (Non-Cascade):** saat 1 batch memproses beberapa entitas/tabel independen secara berurutan, pastikan kegagalan 1 entitas dicatat jelas (`failed_entities`) tanpa membatalkan secara diam-diam entitas yang sudah sukses, lalu akhiri task dengan status gagal agar alert tetap terkirim dan re-run bersifat idempoten.
- **Backfill Bertahap (Chunked Date Range):** untuk backfill rentang panjang (mis. 30–365 hari), pecah secara eksplisit menjadi potongan harian/mingguan dan jalankan berurutan dengan jeda (*sleep/throttle*) agar tidak menghabiskan kuota API atau disk IOPS DWH.
- **Batas Memori Per Iterasi:** saat melakukan loop antar-entitas dalam 1 proses, kosongkan buffer/objek data besar di akhir tiap iterasi agar penggunaan RAM tidak terus naik.

<!-- checklist -->
- [ ] Konkurensi pipeline dibatasi ketat secara statis agar sesuai kapasitas RAM/CPU host dan rate-limit sumber.
- [ ] Backfill rentang panjang dijalankan dalam chunk tanggal kecil secara berurutan dan idempoten.
- [ ] Kegagalan pada salah satu entitas dalam loop dicatat eksplisit dan memicu status gagal yang dapat di-retry tanpa duplikasi data.
