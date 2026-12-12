---
id: observability/telemetry/logs-only
domain: observability
group: telemetry
title: "Telemetry: Structured JSON Logs Terpusat (Ringan)"
description: "Observabilitas hemat resource berbasis structured JSON logs di stdout/stderr dengan rotasi log Docker tanpa server metrik eksternal."
order: 10
conflicts:
  - observability/telemetry/logs-and-error-tracking
  - observability/telemetry/metrics-and-otel
---

## Telemetry Ringan: Structured JSON Logs
Cocok untuk proyek MVP atau deployment 1 VPS yang memprioritaskan kesederhanaan operasional:
- **Stdout/Stderr JSON Satu Baris:** seluruh container pipeline, pusher, dan Data API menulis log JSON satu baris per event agar mudah di-filter memakai `jq` atau agregator log ringan.
- **Ringkasan Akhir Run (*Run Summary Log*):** setiap job wajib menutup eksekusinya dengan tepat 1 log berlevel `INFO` (atau `ERROR` bila gagal) berisi total `rows_in`, `rows_out`, `rows_quarantined`, `duration_ms`, dan `watermark_to`.
- **Dilarang Spam Log per Baris:** jangan mencetak log di dalam loop baris per baris data; cukup cetak log progres per chunk/batch besar.

<!-- checklist -->
- [ ] Seluruh service menulis structured JSON log ke stdout/stderr dengan 1 log ringkasan per akhir run
- [ ] Tidak ada logging di dalam loop baris data yang memicu ledakan ukuran disk log
