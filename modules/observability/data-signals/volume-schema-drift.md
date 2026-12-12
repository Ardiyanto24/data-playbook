---
id: observability/data-signals/volume-schema-drift
domain: observability
group: data-signals
title: "Data Signal: Volume Anomaly, Schema Drift & Null Spike"
description: "Deteksi otomatis penurunan/lonjakan jumlah baris terhadap baseline historis, perubahan skema tak terduga, dan lonjakan rasio NULL."
order: 31
---

## Pemantauan Volume Anomaly, Schema Drift & Null Spike
Menangkap degradasi kualitas data secara dini sebelum merusak angka laporan:
- **Baseline Volume Bergulir (*Rolling Baseline*):** bandingkan `rows_loaded` per partisi/hari terhadap rata-rata/median 7–14 hari pada hari yang sama (*day-of-week aware*, mis. Senin vs Minggu) agar tidak memicu false alarm akhir pekan.
- **Deteksi Lonjakan NULL & Distribusi:** pantau persentase `NULL` pada kolom bisnis penting dan kemunculan nilai kategori/status asing yang belum dikenal di tabel referensi.
- **Pelacakan Schema Drift:** setiap penambahan, penghapusan, atau perubahan tipe kolom sumber wajib memicu event observabilitas (beserta daftar kolom terdampak dan `run_id`).

<!-- checklist -->
- [ ] Deteksi anomali volume memakai baseline historis yang peka pola harian/mingguan
- [ ] Lonjakan rasio NULL pada kolom kunci dan perubahan skema sumber tercatat dan memicu sinyal alert
