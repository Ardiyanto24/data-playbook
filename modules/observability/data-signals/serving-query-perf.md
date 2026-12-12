---
id: observability/data-signals/serving-query-perf
domain: observability
group: data-signals
title: "Data Signal: Performa Query Serving, Infra VPS & Cost Telemetry"
description: "Pemantauan slow query, p95 latency, saturasi connection pool Serving DB, disk/WAL lag VPS, serta bytes_scanned dan tren biaya DWH."
order: 33
---

<!-- target: observability -->
## Pemantauan Performa Serving, Resource Infra & Biaya Query
Menghubungkan kesehatan pipeline dengan pengalaman pengguna akhir dan kendali biaya operasional:
- **Performa Query & Pool Serving:** pantau `p95`/`p99` query latency, `pg_stat_statements` / slow query > ambang, jumlah query dibatalkan `statement_timeout`, dan tingkat saturasi connection pool (`active / max_connections`).
- **Kesehatan Infra & Storage:** pantau pemakaian disk VPS (alert wajib di 75% Warning / 85% Critical), pertumbuhan ukuran tabel/partisi, serta lag replication slot / ukuran direktori WAL bila CDC aktif.
- **Cost & Compute Telemetry:** catat `bytes_scanned` / `slot_ms` / durasi warehouse query per pipeline/tag agar query mahal yang mendadak membengkak langsung teridentifikasi.

<!-- checklist -->
- [ ] Slow query, p95 latency, dan saturasi connection pool Serving dipantau terhadap ambang OBSERVABILITY_SPEC.md
- [ ] Pertumbuhan disk VPS, WAL lag (jika CDC), dan bytes_scanned/biaya query DWH tercatat berkala

<!-- target: serving -->
## Ekspose Statistik Performa pada Serving Store
- Aktifkan `pg_stat_statements` (pada Postgres Serving) atau `system.query_log` (pada ClickHouse) dengan retensi terkendali agar query lambat dari App/BI dapat diidentifikasi tepat ke nama view/query-nya.

<!-- checklist -->
- [ ] Statistik slow query (pg_stat_statements atau query_log) aktif pada Serving Store
- [ ] Query lambat dapat ditelusuri ke role konsumen atau nama view yang memicunya

<!-- target: consumption -->
## Telemetry Latency & Error Rate di Jalur Konsumen
- Pada Data API (jika aktif), catat metrik `http_request_duration_seconds` (`p50`/`p95`/`p99`) per route dan status code (`2xx`/`4xx`/`5xx`) serta header `X-Data-Freshness` bila tersedia.

<!-- checklist -->
- [ ] Data API mencatat latency p95 dan rasio error 4xx/5xx per endpoint
- [ ] Lonjakan timeout query konsumen terpisah jelas antara app_reader dan bi_reader

<!-- target: ops -->
## Alert Resource Disk, Memori & Biaya Infra
- Pasang probe pemantauan disk volume DB/DWH/WAL, OOM kill container, dan budget alert cloud/VPS sesuai ambang di `OBSERVABILITY_SPEC.md`.

<!-- checklist -->
- [ ] Alert disk VPS (75%/85%) dan deteksi container OOMKill aktif
- [ ] Query/cost tag terpasang sehingga lonjakan biaya dapat ditelusuri ke pipeline pemiliknya
