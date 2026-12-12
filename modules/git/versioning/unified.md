---
id: git/versioning/unified
domain: git
group: versioning
title: "Strategi Versioning: Unified Monorepo SemVer"
description: Satu versi SemVer tunggal untuk seluruh monorepo (vX.Y.Z) beserta aturan bump Major/Minor/Patch dan sinkronisasi tag Docker/rilis.
order: 30
conflicts:
  - git/versioning/scoped
---

## Strategi Versioning: Unified SemVer (`vX.Y.Z`)

Seluruh komponen monorepo dirilis secara sinkron di bawah 1 nomor versi Semantic Versioning tunggal (`v1.0.0`, `v1.1.0`, `v2.0.0`), cocok untuk tim kecil atau topologi aplikasi seragam (`single-app` / `modular-monolith`).

### Aturan Bump SemVer Data Platform
- **MAJOR (`vX.0.0`):** perubahan skema breaking pada kontrak Mart publik, Serving Store, atau Data API OpenAPI (`v1 -> v2`), maupun migrasi engine DWH/Orchestrator besar.
- **MINOR (`v1.Y.0`):** penambahan sumber data baru, tabel Mart/Serving baru, kolom aditif baru, atau fitur pipeline non-breaking.
- **PATCH (`v1.0.Z`):** perbaikan bug extractor/SQL, penyesuaian timeout/retry, perbaikan test DQ, atau hardening konfigurasi Ops tanpa perubahan kontrak output.

### Aturan Tagging & Rilis
- Buat annotated tag di commit `main` yang sudah lulus CI: `git tag -a v1.2.0 -m "release: v1.2.0"`.
- Gunakan tag rilis yang sama sebagai tag container image (`app:v1.2.0`) dan metadata versi deployment orchestrator sehingga mudah melakukan rollback 1 langkah ke versi sebelumnya.
- Pelihara `CHANGELOG.md` (terutama catatan migrasi DDL Serving dan kebutuhan backfill pasca-rilis).

<!-- checklist -->
- [ ] Seluruh rilis monorepo menggunakan satu tag SemVer terpadu (`vX.Y.Z`) yang selaras dengan tag image container produksi.
- [ ] Kenaikan MAJOR/MINOR/PATCH mengikuti dampak kontrak data serta mencatat langkah migrasi/backfill di `CHANGELOG.md`.
