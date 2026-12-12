---
id: ops/_core
domain: ops
group: _core
title: Standar Inti Infra & Operasional Data Engineering
description: Isolasi environment dev/staging/prod, Docker & resource hygiene, isolasi jaringan database/UI, aturan secret universal, serta backup & disaster recovery.
order: 0
---

## Standar Inti Infra & Operasional Data Engineering

Aturan operasional dasar berikut wajib diterapkan pada seluruh komponen infrastruktur (Ingestion, DWH, Serving, Consumption, dan Orchestrator) di direktori `ops/`.

### 1. Isolasi Environment Ketat (`dev` / `staging` / `prod`)
- **Zero Production Write Access dari `dev`/`staging`:** lingkungan `dev` dan `staging` **dilarang keras** memegang kredensial tulis (ataupun admin) ke DWH, Serving DB, Object Storage bucket, maupun secret produksi.
- **Isolasi Pengembangan Lokal (`dev`):** developer bekerja menggunakan schema pribadi (`dev_<user>`), sample/fixture sintetis lokal, atau stack Docker lokal (`ops/docker-compose.yml`), bukan menguji skrip eksperimen langsung di produksi.
- **Konfigurasi Lingkungan Eksplisit:** selalu gunakan variabel `APP_ENV` (`dev` / `staging` / `prod`) untuk membedakan prefix bucket, nama database/schema, dan kanal alert.

### 2. Docker & Resource Hygiene
- Struktur minimum folder `ops/`:
  - `ops/docker-compose.yml` (development lokal)
  - `ops/docker-compose.prod.yml` (konfigurasi produksi)
  - `ops/.env.example` (daftar variabel lengkap tanpa nilai rahasia)
  - `ops/scripts/backup.sh` & `ops/scripts/restore.sh` (backup/restore teruji)
  - `ops/scripts/maintenance.sh` (rotasi/prune/vacuum)
- **Standar Dockerfile Produksi:**
  - Gunakan **multi-stage build** untuk image ramping.
  - Jalankan proses sebagai **non-root user** (`USER appuser`).
  - **Pin seluruh versi base image** (`python:3.12.8-slim`, `postgres:16.6-alpine`) — **dilarang `:latest`**.
- **Batas Resource & Log Rotation Wajib:** setiap service container wajib mendefinisikan `mem_limit` (atau `deploy.resources.limits.memory`), `cpus`, `healthcheck`, dan Docker JSON log rotation (`max-size: "20m"`, `max-file: "5"`) untuk mencegah OOM-killer serta disk penuh.

```yaml
# Pola wajib service container di ops/docker-compose.prod.yml
services:
  pipeline_worker:
    image: registry.internal/data-worker:1.2.0
    restart: unless-stopped
    mem_limit: 2g
    cpus: 1.5
    logging:
      driver: json-file
      options:
        max-size: "20m"
        max-file: "5"
```

### 3. Isolasi Jaringan
- Port internal data — DWH, PostgreSQL Serving (`5432`), ClickHouse (`8123`/`9000`), Redis (`6379`), MinIO (`9000`/`9001`), dan UI Orchestrator — **dilarang bind ke `0.0.0.0` publik** tanpa firewall ketat.
- Bind service internal ke `127.0.0.1` atau private Docker/VPC network; akses operator/BI dilakukan lewat **VPN (WireGuard/Tailscale)**, SSH tunnel, atau reverse proxy ber-TLS + autentikasi kuat.

### 4. Aturan Secret Universal
- Seluruh kredensial API/OAuth, Service Account JSON, password DB, token webhook, dan `PII_SALT`/`ENC_KEY` **dilarang masuk kode sumber, definisi DAG, `Dockerfile`, maupun image build layer**.
- Seluruh aplikasi & skrip pipeline wajib menyaring/redact kredensial agar tidak pernah tercetak di `stdout`, traceback, atau pesan alert.
- Pisahkan penyimpanan `PII_SALT` dari bundel backup database/DWH.

### 5. Backup & Disaster Recovery
- **3-2-1 Prinsip Minimal:** simpan backup DWH, Serving DB (bila stateful), Object Storage (aktif versioning), dan **metadata DB Orchestrator** ke lokasi storage terpisah dari host produksi.
- **Uji Restore Berkala:** backup yang tidak pernah diuji restore dianggap tidak ada; jadwalkan verifikasi restore ke instance sementara secara berkala dan dokumentasikan target RPO/RTO di runbook `ops/`.

<!-- checklist -->
- [ ] Kredensial `dev` dan `staging` terisolasi total tanpa hak tulis ke DWH, Serving, maupun Object Storage produksi.
- [ ] Seluruh `Dockerfile` memakai multi-stage build, non-root user, dan base image berversi ter-pin (nol `:latest`), serta seluruh service memiliki `mem_limit`, `cpus`, `healthcheck`, dan log rotation.
- [ ] Tidak ada port database, broker, Object Storage internal, maupun UI Orchestrator yang terekspos langsung ke internet publik tanpa VPN/TLS+auth.
- [ ] Kredensial dan `PII_SALT` bebas dari kode/image/log, dan jadwal backup + skrip uji restore tersedia untuk DWH, Serving, serta metadata DB Orchestrator.
