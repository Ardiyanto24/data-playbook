---
id: git/branching/main-staging
domain: git
group: branching
title: "Branching Strategy: Main + Staging"
description: Model dua branch jangka panjang (main untuk produksi dan staging untuk integrasi/verifikasi pipeline pra-rilis) dengan feature branch pendek.
order: 10
conflicts:
  - git/branching/trunk-main
---

## Strategi Branching: `main` + `staging`

Cocok untuk tim dan pipeline produksi yang membutuhkan tahap verifikasi terintegrasi di environment `staging` (uji end-to-end Ingestion -> DWH -> Serving) sebelum promosi ke `prod`.

### Aturan Alur Branch
- **Branch Jangka Panjang:**
  - `main`: 100% merepresentasikan state produksi; **protected branch** (dilarang direct push, wajib lulus CI + PR promosi dari `staging` atau `hotfix/*`).
  - `staging`: branch integrasi pra-produksi yang men-deploy otomatis ke environment `staging`; protected dari force push.
- **Branch Kerja Pendek:**
  - `feat/<domain>-<deskripsi>` (dari `staging`) -> PR ke `staging`.
  - `fix/<domain>-<deskripsi>` (dari `staging`) -> PR ke `staging`.
  - `hotfix/<deskripsi>` (dari `main` khusus insiden produksi P1) -> PR ke `main`, lalu segera back-merge ke `staging` agar tidak terjadi drift.
- **Promosi ke Produksi:** buat PR `staging -> main` setelah seluruh pipeline integrasi dan Quality Gate di `staging` terkonfirmasi hijau (gunakan merge commit biasa untuk `staging -> main`, dan squash merge untuk `feat/* -> staging` agar histori bersih).
- **Hapus Branch Setelah Merge:** aktifkan auto-delete head branch setelah PR di-merge.

### Anti-Pattern
- Mengubah kode langsung di `main` lalu lupa mem-backport ke `staging` sehingga rilis berikutnya menimpa perbaikan darurat.
- Menyimpan feature branch berumur berminggu-minggu tanpa rebase/sync dari `staging` hingga menimbulkan konflik migrasi DDL Serving dan model SQL.

<!-- checklist -->
- [ ] Branch `main` dan `staging` berstatus protected tanpa direct push serta seluruh fitur baru masuk melalui PR ke `staging` terlebih dahulu.
- [ ] Promosi `staging -> main` hanya dilakukan setelah verifikasi pipeline dan Quality Gate di environment `staging` lulus.
- [ ] Setiap `hotfix/*` yang di-merge ke `main` segera di-back-merge ke `staging`.
