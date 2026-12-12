---
id: ingestion/topology/single-app
domain: ingestion
group: topology
title: Single App / Monolith Runner
description: Satu aplikasi & satu container runner yang mengeksekusi seluruh sumber ingestion dalam alur seragam untuk proyek ringan atau MVP
order: 20
conflicts:
  - ingestion/topology/modular-monolith
  - ingestion/topology/isolated-extractors
  - ingestion/cadence/multi-cadence
---

## Topologi Ingestion: Single App / Monolith Runner

Seluruh sumber data ditarik oleh satu aplikasi dan satu container runtime dalam satu gelombang eksekusi seragam:

1. **Struktur Direktori Ringkas & Jelas:**
   - Organisasi kode cukup dalam satu paket `ingestion/` yang rapi dengan pemisahan file per sumber agar mudah dibaca dan direfaktor di kemudian hari:
     ```text
     ingestion/
       src/
         config.py          # validasi env fail-fast terpusat
         state.py           # pembacaan/penyimpanan watermark per (source, resource)
         runner.py          # urutan eksekusi seluruh sumber & ringkasan metrik
         sources/
           erp_db.py
           external_api.py
       tests/
       Dockerfile
       pyproject.toml
     ```
   - Hindari over-engineering (jangan membangun plugin framework, message bus internal, atau microservice terpisah selama proyek berada di topologi `single-app`).

2. **Isolasi Kegagalan & Eksekusi Terukur di Dalam Runner:**
   - Meskipun berjalan dalam satu proses, jalankan setiap sumber dalam blok `try...except` terpisah yang mencatat status sukses/gagal dan metrik per sumber secara eksplisit, lalu kembalikan exit code non-zero di akhir run jika minimal satu sumber kritis gagal (*fail-after-summary* atau *fail-fast* sesuai kebijakan kritis proyek).
   - Commit watermark selalu dilakukan per `(source, resource)` segera setelah masing-masing resource selesai dimuat — **dilarang** menunda commit watermark seluruh sumber ke paling akhir yang menyebabkan sumber yang sudah sukses ditarik ulang sia-sia saat sumber lain gagal.
   - Sediakan flag opsional `--only <source>` di CLI untuk memudahkan debugging lokal dan backfill manual satu sumber tanpa mengulang seluruh batch.

3. **Batas Skalabilitas & Pemicu Migrasi Topologi:**
   - Tetapkan batas memori container dan proses sumber secara sekuensial (atau konkurensi sangat terbatas) agar puncak RAM tetap rendah.
   - Jika proyek mulai membutuhkan jadwal berbeda antar-sumber (mis. data transaksi tiap 15 menit sementara master data harian) atau jumlah sumber memicu konflik dependency library, migrasikan topologi ke `modular-monolith` atau `isolated-extractors` melalui `reconfigure`.

<!-- checklist -->
- [ ] Seluruh extractor dikemas dalam satu aplikasi/container `ingestion/` dengan konfigurasi terpusat dan tanpa over-engineering lintas-service
- [ ] Kegagalan satu sumber tercatat jelas di structured log, watermark di-commit per `(source, resource)`, dan exit code non-zero dikembalikan bila ada kegagalan
- [ ] CLI runner menyediakan opsi `--only <source>` serta parameter window eksplisit untuk keperluan debugging dan backfill manual
