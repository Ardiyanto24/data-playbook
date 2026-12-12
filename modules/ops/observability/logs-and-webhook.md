---
id: ops/observability/logs-and-webhook
domain: ops
group: observability
title: "Observability: Structured JSON Logs & Alert Webhook"
description: Observability ringan berbasis structured JSON logs dengan correlation ID, log rotation host, healthcheck dasar, dan notifikasi webhook Slack/Telegram/Email.
order: 30
conflicts:
  - ops/observability/metrics-and-tracing
---

## Observability & Monitoring: Structured JSON Logs & Webhook

Pendekatan ramping ber-overhead rendah untuk VPS/tim kecil yang tetap memberikan visibilitas tajam terhadap setiap eksekusi pipeline dan kesehatan host.

### Aturan Wajib Structured Logging
- **100% Structured JSON ke `stdout`/`stderr`:** seluruh skrip Python/Go/TS dan wrapper pipeline wajib mengeluarkan log JSON satu baris per event (bukan `print()` bebas) dengan skema field konsisten:
  - `timestamp` (UTC ISO-8601)
  - `level` (`INFO`, `WARN`, `ERROR`)
  - `service` / `component` (`ingestion`, `warehouse`, `serving`, `data-api`, `orchestration`)
  - `env` (`dev`/`staging`/`prod`)
  - `run_id` / `batch_id` (correlation ID lintas tahap)
  - `source` / `model` / `table`, `rows_extracted` / `rows_loaded`, `duration_ms`, dan `error_code` (saat gagal).
- **Redaksi Otomatis:** pastikan logger menyaring header `Authorization`, password DSN, token, dan field PII sebelum mencetak ke `stdout`.
- **Log Rotation & Retensi:** wajib aktifkan Docker log rotation (`max-size`, `max-file`) atau `logrotate` sistem agar file log tidak menghabiskan disk VPS.

### Aturan Wajib Alerting & Host Heartbeat
- **Webhook Alert Terstandar:** kirim notifikasi terformat ke Slack/Telegram/Email pada:
  1. Kegagalan pipeline / Quality Gate / rekonsiliasi Serving.
  2. Disk VPS melewati ambang kritis (`>= 80%` Warning, `>= 90%` Critical).
  3. Container inti berhenti tak terduga atau backup harian gagal.
- **Dead-Man's Switch / Heartbeat Eksternal:** gunakan layanan ping gratis/ringan (mis. Healthchecks.io / Uptime Kuma) yang menerima ping setelah pipeline harian & backup sukses — agar *silent failure* (VPS mati atau cron daemon macet) tetap memicu alert.

<!-- checklist -->
- [ ] Seluruh komponen pipeline menulis structured JSON logs ke `stdout`/`stderr` dengan `run_id`/`batch_id`, metrik baris, durasi, dan redaksi secret/PII.
- [ ] Log rotation aktif pada seluruh container/host dan webhook alert memantau kegagalan pipeline, backup, serta kapasitas disk (`>= 80%`).
- [ ] Tersedia mekanisme heartbeat / dead-man's switch eksternal untuk mendeteksi silent failure saat host atau scheduler berhenti berjalan.
