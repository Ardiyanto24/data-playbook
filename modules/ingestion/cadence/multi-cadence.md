---
id: ingestion/cadence/multi-cadence
domain: ingestion
group: cadence
title: Multi-Cadence (Jadwal per Modul / Endpoint Group)
description: Jadwal, watermark, dan isolasi kegagalan independen per kelompok endpoint (termasuk dalam satu sumber) dengan shared auth lock dan shared rate-limit pool
order: 31
requires:
  - ingest:per-resource-dispatch
conflicts:
  - ingestion/cadence/uniform-cadence
  - ingestion/topology/single-app
---

<!-- target: ingestion -->
## Model Jadwal Ingestion: Multi-Cadence per Resource Group

Setiap kelompok entitas/endpoint — termasuk beberapa endpoint berbeda dari sistem sumber yang sama (mis. API marketplace: `orders` tiap 15 menit, `products` harian, `settlements` harian sliding-window H-7) — berjalan dengan jadwal, watermark, dan isolasi kegagalan masing-masing:

1. **Granularitas State & Isolasi Kegagalan:**
   - Setiap kelompok jadwal wajib memiliki identitas eksplisit `(source, resource_group)` yang menjadi kunci primer penyimpanan state/watermark.
   - Kegagalan pada satu `resource_group` (mis. endpoint `settlements` sedang maintenance) **dilarang** memblokir eksekusi atau menghentikan pembaruan watermark `resource_group` lain (mis. `orders`).
   - Kelompokkan endpoint yang saling bergantung erat secara referensial (mis. `order_headers` + `order_items` dari satu API fan-out) ke dalam satu `resource_group` agar tidak terjadi ketimpangan data parsial.

2. **Shared Auth / Token Refresh Lock (Wajib untuk Multi-Job Satu Sumber):**
   - Bila beberapa `resource_group` berbagi satu akun API/OAuth dengan mekanisme *rotating refresh token*, **dilarang** membiarkan tiap job melakukan `refresh_token` sendiri secara serempak (akan memicu *race condition* & pencabutan token).
   - Wajib gunakan **shared token store + distributed lock** (mis. Redis lock / PostgreSQL advisory lock) di sekitar alur cek-expiry -> refresh -> simpan token baru, sehingga hanya 1 worker yang me-refresh token sementara worker lain menunggu lalu membaca token terbaru.

3. **Shared Rate-Limit Pool (Kuota Bersama per Sistem Sumber):**
   - Jika API eksternal atau DB sumber menerapkan batas kuota global per akun/tenant (mis. 10 req/detik atau 5 koneksi paralel total), seluruh `resource_group` dari sumber yang sama wajib berbagi **distributed rate-limit pool** (mis. token bucket bersama di Redis atau pool kuota terpusat).
   - **Dilarang** hanya memasang rate limiter in-memory lokal di masing-masing proses ketika dua atau lebih jadwal dari sumber yang sama dapat berjalan tumpang tindih.

<!-- checklist -->
- [ ] State dan watermark di-key secara ketat per `(source, resource_group)` sehingga kegagalan satu grup tidak memblokir grup lain
- [ ] Sumber dengan OAuth/rotating token yang diakses paralel oleh banyak jadwal memakai shared token store + distributed refresh lock (anti token race condition)
- [ ] Seluruh jadwal paralel yang menyasar sistem sumber yang sama mematuhi shared rate-limit pool global (bukan hanya throttle lokal per proses)

<!-- target: orchestration -->
## Orkestrasi Multi-Cadence: Resource Pools & Staggered Scheduling

1. **Jadwal Terpisah & Staggering:**
   - Definisikan jadwal (DAG/Asset Schedule) terpisah per `(source, resource_group)` sesuai kebutuhan SLA masing-masing.
   - Terapkan **staggered cron** (mis. menit `:02`, `:17`, `:32`, `:47` alih-alih semua jatuh tepat di `:00`) untuk mencegah *thundering herd* pada menit awal jam terhadap API eksternal maupun CPU/RAM host.
2. **Source Concurrency Pool & Anti-Overlap:**
   - Buat **Concurrency Pool** di Orchestrator per sistem sumber (mis. `pool_marketplace_api` dengan slot maksimal 2, `pool_erp_replica` dengan slot maksimal 3) agar gabungan seluruh jadwal multi-cadence tidak pernah melampaui batas kuota sumber.
   - Tetapkan `max_active_runs=1` per `(source, resource_group)` agar satu grup tidak berjalan ganda bertumpuk saat backfill atau perlambatan sementara.

<!-- checklist -->
- [ ] Setiap `(source, resource_group)` memiliki jadwal & SLA sendiri dengan waktu mulai staggered (menghindari penumpukan di menit `:00`)
- [ ] Concurrency Pool per sistem sumber dan `max_active_runs=1` per `resource_group` aktif di Orchestrator

<!-- target: ops -->
## Infrastruktur Pendukung Multi-Cadence (Shared Lock & Coordination Store)

1. **Store Koordinasi Persisten & Ringan:**
   - Sediakan coordination store terpusat yang persisten dan berlatensi rendah (Redis/Valkey atau tabel coordination/advisory lock di PostgreSQL internal) untuk menyimpan shared OAuth token terenkripsi, distributed lock refresh token, serta counter shared rate-limit pool.
   - Pastikan seluruh lock memiliki **TTL (lease timeout)** agar lock otomatis terlepas bila worker crash di tengah proses refresh token.
2. **Keamanan Token & Monitoring:**
   - Token akses/refresh yang disimpan di shared store wajib terenkripsi (*at-rest encryption* dengan kunci dari secret manager) dan tidak pernah dicetak ke log.
   - Pantau rasio `429 Too Many Requests` serta jumlah kegagalan refresh token per sistem sumber untuk mendeteksi kebocoran kuota antar-jadwal secara dini.

<!-- checklist -->
- [ ] Shared coordination store (Redis/Postgres lock) tersedia dengan TTL lock otomatis dan enkripsi at-rest untuk shared OAuth/API token
- [ ] Metrik HTTP `429` dan kegagalan auth refresh dipantau per sistem sumber untuk menjaga keseimbangan kuota antar-jadwal
