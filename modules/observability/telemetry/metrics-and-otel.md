---
id: observability/telemetry/metrics-and-otel
domain: observability
group: telemetry
title: "Telemetry: Prometheus, Grafana & OpenTelemetry Tracing"
description: "Observabilitas produksi penuh dengan metrik time-series (Prometheus/Grafana), distributed trace_id OpenTelemetry lintas tahap, dan dashboard SLA."
order: 12
conflicts:
  - observability/telemetry/logs-only
  - observability/telemetry/logs-and-error-tracking
---

<!-- target: observability -->
## Telemetry Penuh: Metrics, Dashboards & OpenTelemetry
Untuk sistem produksi berskala menengah hingga besar yang membutuhkan tren performa jangka panjang dan pelacakan end-to-end:
- **Metrik Pipeline Wajib (Prometheus / OTel Metrics):** ekspos atau dorong (via Pushgateway/OTLP) metrik standar:
  - `pipeline_run_duration_seconds{domain, pipeline, status}`
  - `pipeline_rows_processed_total{domain, source_or_model, outcome}`
  - `pipeline_last_success_timestamp_seconds{domain, pipeline}` (dasar alert freshness SLA)
  - `dq_check_failures_total{model, check_type, severity}`
- **Distributed `trace_id` (OpenTelemetry):** teruskan `TRACEPARENT` dari Orchestrator ke extractor, transform job, dan serving loader sehingga seluruh durasi end-to-end terlihat dalam 1 trace.
- **Anti-High-Cardinality:** dilarang memakai `run_id`, `order_id`, `user_id`, atau `timestamp` sebagai label metrik Prometheus (simpan di log/trace/ledger, bukan label metrik!).

<!-- checklist -->
- [ ] Metrik durasi, volume baris, last_success_timestamp, dan kegagalan DQ terekam dengan label rendah kardinalitas
- [ ] Propagasi trace_id OpenTelemetry menghubungkan Orchestrator ke tahap downstream tanpa membocorkan PII

<!-- target: ops -->
## Hosting Stack Monitoring (Prometheus / Grafana / OTel Collector)
- Jalankan Prometheus, Grafana, Loki, dan OTel Collector di jaringan privat (dilarang ekspos port internal `9090`/`4317`/`4318` ke publik; UI Grafana wajib di balik reverse proxy ber-autentikasi).
- Tetapkan retensi penyimpanan metrik/log (mis. 15–30 hari di VPS) dan batas memori container agar stack monitoring tidak menghabiskan disk server data.

<!-- checklist -->
- [ ] Port Prometheus/OTel hanya terbuka di jaringan privat dan UI Grafana dilindungi autentikasi
- [ ] Retensi disk dan mem_limit container monitoring dikonfigurasi eksplisit
