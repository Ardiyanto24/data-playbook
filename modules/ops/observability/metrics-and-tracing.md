---
id: ops/observability/metrics-and-tracing
domain: ops
group: observability
title: "Observability: Metrics, Dashboards & Tracing (Prometheus / Grafana / Loki / Sentry)"
description: Stack observability penuh untuk memantau metrik pipeline, antrean worker, kesehatan host/DB (CPU/RAM/disk/WAL), kesegaran data, pertumbuhan tabel, serta error tracking.
order: 31
conflicts:
  - ops/observability/logs-and-webhook
---

## Observability & Monitoring: Metrics, Dashboards & Tracing

Stack observability menyeluruh (Prometheus + Grafana + Loki/Cloud Logging + Sentry/OpenTelemetry) untuk memantau kesehatan infrastruktur, performa pipeline, dan kesegaran data secara proaktif.

### 1. Empat Kelompok Metrik Wajib Dipantau
- **Metrik Pipeline & Data (Custom Exporter / StatsD / Pushgateway / OTel):**
  - `pipeline_run_duration_seconds{pipeline, domain, status}`
  - `pipeline_rows_processed_total{stage, source, table}` & `pipeline_rows_quarantined_total`
  - `data_freshness_lag_seconds{table, layer}` (selisih waktu sekarang terhadap `_synced_at` / `_ingested_at`)
  - `dq_test_failures_total{severity, model}` & `serving_reconciliation_diff{table}`
- **Metrik Orchestrator:** panjang antrean worker (*queue depth*), jumlah slot pool terpakai, scheduler heartbeat, dan tingkat kegagalan retry.
- **Metrik Infrastruktur & Storage Engine:**
  - Host/Node (`node_exporter` / `cAdvisor`): CPU, RAM, OOM event, Disk usage & inode, disk IOPS.
  - Database (`postgres_exporter`, ClickHouse metrics, Redis exporter): koneksi aktif vs `max_connections`, lock wait/deadlock, WAL size/replication slot lag (khusus CDC), slow queries, dan pertumbuhan ukuran tabel/partisi per hari.
- **Metrik Data API (Bila Aktif):** request rate, error rate (`4xx`/`5xx`), dan latency `p50`/`p95`/`p99` per endpoint.

### 2. Centralized Logging & Error Tracking
- Kumpulkan seluruh structured JSON logs (dengan `run_id`/`batch_id` dan `trace_id`) secara terpusat ke **Loki / Cloud Logging / ELK** dengan kebijakan retensi terdefinisi (mis. 30 hari).
- Integrasikan exception tracking (**Sentry / GlitchTip / Cloud Error Reporting**) pada extractor, loader, dan Data API dengan scrub/redaksi PII & secret otomatis.

### 3. Alert Rules & Dashboard as Code
- Simpan seluruh definisi dashboard Grafana dan alert rules Prometheus/Alertmanager di `ops/monitoring/` (Git-versioned), bukan klik manual di UI yang hilang saat rebuild.
- Rutekan alert sesuai severity (`CRITICAL` vs `WARNING`) dengan grouping dan *for duration* (mis. `for: 5m`) untuk menghindari alert palsu dari lonjakan sesaat.

<!-- checklist -->
- [ ] Metrik pipeline (durasi, volume baris, freshness lag, DQ failures), orchestrator queue, infrastruktur (CPU/RAM/disk/OOM), dan database aktif dikumpulkan.
- [ ] Structured logs terpusat (Loki/Cloud Logging) berkorelasi dengan `run_id`/`batch_id` serta exception tracking aktif dengan redaksi PII/secret.
- [ ] Dashboard dan alert rules disimpan sebagai kode di `ops/monitoring/` dengan routing severity dan anti-flapping (`for` window).
