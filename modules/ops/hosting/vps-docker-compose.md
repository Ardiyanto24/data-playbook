---
id: ops/hosting/vps-docker-compose
domain: ops
group: hosting
title: "Infra Hosting: VPS + Docker Compose"
description: Operasional platform data pada satu atau beberapa VPS menggunakan Docker Compose, reverse proxy Caddy/Nginx ber-TLS, firewall UFW/private network, dan volume persisten terkelola.
order: 10
conflicts:
  - ops/hosting/cloud-managed-hybrid
  - ops/hosting/kubernetes-cluster
---

## Topologi Infrastruktur: VPS + Docker Compose

Seluruh atau sebagian besar komponen platform data dijalankan di atas 1 atau beberapa VPS Linux menggunakan Docker Compose + reverse proxy (Caddy/Nginx).

### Aturan Wajib Setup & Hardening VPS
- **Pemisahan Jaringan Docker (`internal: true`):** tempatkan DWH, Serving DB, Redis, MinIO, dan metadata DB pada Docker network `internal: true` (tidak terhubung langsung ke publik); hanya reverse proxy (Caddy/Nginx) yang mempublikasikan port `80`/`443`.
- **Reverse Proxy TLS & Autentikasi:**
  - Arahkan Data API dan UI internal (BI/Orchestrator) melalui Caddy/Nginx dengan HTTPS otomatis (Let's Encrypt / internal CA), security headers, dan lapisan autentikasi / IP allowlist VPN untuk UI admin.
- **Firewall Host (`ufw` / Cloud Firewall) & SSH Hardening:**
  - Tutup seluruh port masuk kecuali `443` (dan `80` untuk ACME challenge) serta port VPN/SSH berbasis key-only (`PasswordAuthentication no`, `PermitRootLogin no`).
  - Waspadai perilaku Docker yang dapat membypass `ufw` jika port di-publish sebagai `5432:5432` — **selalu bind port host lokal ke `127.0.0.1:5432:5432`** atau jangan expose `ports:` ke host sama sekali jika hanya diakses antar-container.
- **Volume Persisten & Mount Terpisah:** arahkan data DWH/Serving/MinIO ke volume/disk data terdedikasi (mis. `/mnt/data/...`) yang terpisah dari OS root volume agar pertumbuhan data tidak membuat host macet.
- **Zero-Downtime Deploy Sederhana:** tarik image versi baru dulu (`docker compose pull`), jalankan migrasi DDL sebelum mengganti container API/worker, lalu `docker compose up -d --remove-orphans` dengan verifikasi healthcheck.

<!-- checklist -->
- [ ] Port database, Redis, MinIO, dan UI admin tidak pernah di-bind ke `0.0.0.0` (hanya `internal: true` network atau `127.0.0.1` + VPN/reverse proxy TLS).
- [ ] Firewall host aktif, SSH hanya menerima key-based auth non-root, dan volume data persisten terpisah dari disk OS root bila tersedia.
- [ ] Deployment produksi menggunakan `ops/docker-compose.prod.yml` dengan image versi ter-pin, `healthcheck`, dan prosedur rollback 1 tag versi.
