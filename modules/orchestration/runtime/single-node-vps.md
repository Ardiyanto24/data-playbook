---
id: orchestration/runtime/single-node-vps
domain: orchestration
group: runtime
title: Single-Node VPS Runtime
description: Menjalankan orchestrator pada satu VPS (Docker Compose / systemd) dengan tuning paralelisme konservatif dan isolasi resource agar tidak mengganggu DWH/Serving.
order: 70
conflicts:
  - orchestration/runtime/multi-worker-queue
  - orchestration/runtime/kubernetes-or-managed
---

<!-- target: orchestration -->
## Topologi Runtime Orchestrator: Single-Node VPS

Seluruh komponen orchestrator (scheduler/daemon, webserver, executor lokal / container runner) berjalan pada 1 VPS.

### Aturan Konkurensi & Eksekusi Single-Node
- **Paralelisme Konservatif:** sesuaikan `parallelism` / `max_concurrent_runs` secara ketat dengan jumlah vCPU dan RAM bebas VPS (aturan praktis: maksimum `1..2` heavy job bersamaan per 2 vCPU & 4 GB RAM yang dialokasikan ke orchestrator).
- **Staggering Jadwal Wajib:** hindari menjalankan seluruh pipeline harian pada jam/menit yang sama karena tidak ada auto-scaling horizontal pada 1 node.
- **Batas Memori Per Task/Container:** setiap job wajib diberi batas memori agar 1 pipeline anomali tidak menghabiskan RAM node dan mematikan scheduler atau database lokal.
- **Anti-State Lokal Non-Persisten:** jangan bergantung pada file sementara di luar volume persisten/Object Storage agar migrasi ke multi-node di masa depan tetap mudah.

<!-- checklist -->
- [ ] Nilai `parallelism` dan `max_concurrent_runs` disesuaikan dengan kapasitas vCPU/RAM VPS dan jadwal antar-pipeline di-stagger.
- [ ] Setiap task/container job memiliki batas memori eksplisit agar tidak memicu OOM pada node tunggal.

<!-- target: ops -->
## Infrastruktur Runtime Orchestrator: Single-Node VPS

Pengamanan dan kestabilan host VPS tunggal yang menjalankan orchestrator (sering berdampingan dengan komponen data lain).

### Aturan Wajib Ops Single-Node
- **Reservasi Resource Container:** di `docker-compose.prod.yml`, berikan `mem_limit` & `cpus` tegas untuk scheduler, webserver, metadata DB, dan container worker sehingga selalu menyisakan headroom `>= 20%` RAM untuk OS dan DWH/Serving bila satu host.
- **Disk & Log Rotation:** aktifkan Docker log rotation (`max-size: "20m"`, `max-file: "5"`) serta cron/timer pembersihan log task orchestrator lama (`> 14–30 hari`) agar root volume tidak pernah penuh `100%`.
- **Restart Policy & Healthcheck:** gunakan `restart: unless-stopped` + `healthcheck` nyata pada setiap layanan orchestrator dan metadata DB.
- **Backup Metadata DB & Config:** jadwalkan backup harian metadata DB orchestrator ke Object Storage terpisah (bukan di disk VPS yang sama) agar pemulihan VPS dapat dilakukan dalam hitungan menit.

<!-- checklist -->
- [ ] Seluruh service orchestrator di `docker-compose.prod.yml` memiliki `mem_limit`, `cpus`, `healthcheck`, `restart: unless-stopped`, dan log rotation.
- [ ] Tersedia pembersihan otomatis log task lama serta backup harian metadata DB orchestrator ke storage eksternal di luar VPS.
