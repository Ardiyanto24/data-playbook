---
id: observability/telemetry/logs-and-error-tracking
domain: observability
group: telemetry
title: "Telemetry: Structured Logs + Error Tracking (Sentry)"
description: "Structured JSON logs dilengkapi pelacakan exception & stack trace terpusat (Sentry atau GlitchTip) dengan PII scrubbing dan tagging run_id."
order: 11
conflicts:
  - observability/telemetry/logs-only
  - observability/telemetry/metrics-and-otel
---

<!-- target: observability -->
## Telemetry Standar: Structured Logs + Error Tracking
Mempercepat diagnosa kegagalan pipeline Python/API tanpa harus menggali log mentah di server:
- **Context Tagging Wajib:** setiap event error ke Sentry/GlitchTip wajib menyertakan tag `env`, `domain`, `pipeline_name`, `source_or_model`, dan `run_id`.
- **Before-Send PII Scrubbing:** wajib pasang hook `before_send` untuk menyensor header `Authorization`, query string token, env secret, serta field PII sebelum payload keluar dari server.
- **Grouping & Noise Control:** bedakan error transien yang sudah di-retry sukses vs error final yang menggagalkan run agar kuota error tracking tidak habis oleh retry sementara.

<!-- checklist -->
- [ ] SDK error tracking menyertakan tag env, domain, pipeline_name, dan run_id
- [ ] Hook before_send menyensor secret dan field PII sebelum event dikirim keluar

<!-- target: ops -->
## Konfigurasi Operasional Error Tracking
- Simpan DSN/token error tracking melalui mekanisme secret management proyek (dilarang hardcode di kode atau Dockerfile).
- Pastikan environment `dev` menonaktifkan pengiriman ke proyek Sentry produksi atau mengarah ke proyek/environment terpisah.

<!-- checklist -->
- [ ] DSN error tracking dikelola lewat secret environment dan terpisah antara dev dan prod
- [ ] Kegagalan koneksi ke layanan error tracking tidak menggagalkan eksekusi pipeline data
