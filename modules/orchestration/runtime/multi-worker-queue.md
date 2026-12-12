---
id: orchestration/runtime/multi-worker-queue
domain: orchestration
group: runtime
title: Multi-Worker Queue Runtime
description: Eksekusi terdistribusi berbasis antrean broker (mis. CeleryExecutor + Redis atau Prefect/Dagster multi-worker) dengan routing queue per profil beban.
order: 71
conflicts:
  - orchestration/runtime/single-node-vps
  - orchestration/runtime/kubernetes-or-managed
  - orchestration/engine/lightweight-scheduler
---

<!-- target: orchestration -->
## Topologi Runtime Orchestrator: Multi-Worker Queue

Scheduler mendelegasikan task melalui message broker / antrean kerja ke beberapa worker terpisah (mis. Airflow `CeleryExecutor` + Redis/RabbitMQ, Prefect multiple Work Pools/Workers, atau Dagster multi-daemon/worker).

### Aturan Queue Routing & Stateless Worker
- **Pisahkan Queue Berdasarkan Profil Beban:** deklarasikan queue eksplisit di definisi task/deployment:
  - `queue="light_io"`: sensor, API ringan, trigger push-down SQL.
  - `queue="heavy_compute"`: extractor volume besar, parsing file/Parquet, loader bulk.
  - `queue="high_priority"`: pipeline near-real-time / SLA P1 agar tidak pernah terblokir di belakang antrean backfill massal.
- **100% Stateless Worker:** task dilarang membaca atau menulis state lokal yang diharapkan dibaca task berikutnya — dua task berurutan hampir pasti jatuh di worker yang berbeda. Seluruh pertukaran data antar-task wajib lewat Object Storage atau tabel DWH.
- **Sinkronisasi Versi Kode:** seluruh node worker dan scheduler wajib menjalankan versi kode/image identik (deploy atomik dari tag/SHA yang sama) agar tidak terjadi *schema/import mismatch* saat eksekusi.

<!-- checklist -->
- [ ] Task dirutekan ke queue eksplisit berdasarkan profil beban dan prioritas (mis. memisahkan pipeline P1 dari antrean backfill).
- [ ] Seluruh task bersifat 100% stateless terhadap filesystem lokal worker dan bertukar data hanya lewat Object Storage atau DWH.

<!-- target: ops -->
## Infrastruktur Runtime Orchestrator: Multi-Worker Queue

Pengelolaan broker antrean, worker fleet, remote logging, dan keamanan jaringan pada arsitektur terdistribusi.

### Aturan Wajib Ops Multi-Worker
- **Remote Logging Wajib:** seluruh worker wajib mengirim task logs ke storage terpusat (S3/GCS/MinIO atau Loki/ELK) agar webserver dapat menampilkan log secara konsisten meskipun worker di-restart atau diganti.
- **Keamanan & Stabilitas Broker:** broker antrean (Redis/RabbitMQ) wajib memakai autentikasi password + jaringan privat (tidak pernah bind publik), atur `maxmemory-policy noeviction` untuk Redis broker agar task queue tidak hilang diam-diam, dan pantau panjang antrean (*queue depth*).
- **Visibility Timeout & Graceful Shutdown:** atur visibility timeout broker lebih panjang daripada `execution_timeout` task terlama agar task panjang tidak diduplikasi ke worker lain, serta aktifkan *graceful shutdown* saat rolling deploy worker.
- **Batas Konkurensi per Worker:** sesuaikan `--concurrency` setiap worker dengan kapasitas CPU/RAM node worker dan pantau metrik *worker heartbeat* / *lost worker alert*.

<!-- checklist -->
- [ ] Remote task logging ke Object Storage/log aggregator aktif pada seluruh worker dan scheduler.
- [ ] Broker antrean terisolasi di jaringan privat ber-autentikasi dengan `noeviction` (Redis), visibility timeout aman, dan monitoring queue depth.
- [ ] Deployment kode/image ke scheduler dan seluruh worker dilakukan serempak dari artifact versi yang identik dengan graceful shutdown.
