---
id: ops/cost/cost-vps-resource
domain: ops
group: cost
title: "Guardrail Biaya & Resource: VPS Resource & Storage Lifecycle"
description: Pengendalian kapasitas VPS (batas RAM/CPU container, disk alert, rotasi partisi/log, VACUUM/compaction terjadwal, dan lifecycle Object Storage lokal) agar stabil tanpa upgrade boros.
order: 40
conflicts:
  - ops/cost/cost-cloud-finops
---

## Disiplin Biaya & Storage Lifecycle: VPS Resource Guardrail

Pada infrastruktur self-hosted VPS, "biaya" terbesar adalah kehabisan RAM (OOM-killer), disk penuh `100%` (yang merusak database), dan bloat storage akibat data/log tidak pernah dirotasi.

### Aturan Wajib Pengendalian Resource VPS
- **Anggaran RAM & CPU Eksplisit:** buat tabel alokasi resource di `ops/docker-compose.prod.yml` dimana total `mem_limit` seluruh layanan inti + puncak job paralel tetap `<= 80%` RAM fisik VPS (sisakan `>= 20%` untuk kernel OS dan page cache).
- **Disk Usage Guard & Alert Dini:**
  - Pasang alert disk pada ambang `75%` (`WARNING`) dan `85%` (`CRITICAL`) — jangan tunggu `95%` karena PostgreSQL/ClickHouse/MinIO bisa langsung berhenti menulis.
  - Khusus jika CDC/Logical Replication aktif, pantau ukuran WAL (`pg_wal`) dan atur `max_slot_wal_keep_size` agar replication slot macet tidak memenuhi disk OLTP maupun DWH.
- **Storage Lifecycle & Rotasi Terjadwal (`ops/scripts/maintenance.sh`):**
  - **PostgreSQL:** verifikasi `autovacuum` ter-tuning untuk tabel high-churn, jadwalkan `VACUUM ANALYZE` pasca bulk load, dan drop partisi kadaluarsa secara otomatis sesuai kebijakan retensi Serving/DWH.
  - **ClickHouse:** gunakan `TTL` pada tabel event/log/partisi lama serta hindari `ALTER TABLE UPDATE/DELETE` berulang yang memicu part explosion.
  - **MinIO / Object Storage Lokal:** aktifkan bucket lifecycle rule untuk menghapus file landing mentah lama atau memindahkannya ke arsip cold storage serta hapus incomplete multipart upload (`> 7 hari`).
  - **Docker & Log:** jadwalkan pembersihan otomatis image tidak terpakai (`docker image prune -af --filter "until=168h"`) dan rotasi log task orchestrator lama (`> 14–30 hari`).

<!-- checklist -->
- [ ] Total alokasi `mem_limit` layanan inti plus puncak job paralel berada di bawah 80% RAM fisik VPS.
- [ ] Alert kapasitas disk aktif sejak 75%/85% (plus WAL disk guard bila memakai CDC).
- [ ] Skrip maintenance terjadwal menjalankan rotasi partisi/TTL, `VACUUM ANALYZE`/compaction, lifecycle bucket landing, serta prune Docker image/log lama.
