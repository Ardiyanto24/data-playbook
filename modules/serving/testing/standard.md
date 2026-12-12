---
id: serving/testing/standard
domain: serving
group: testing
title: "Testing Serving Standar (Produksi)"
description: "Integration test loader terhadap Postgres/Serving DB container lokal mencakup atomic swap atau staging-merge dan uji rekonsiliasi count & sum."
order: 81
conflicts:
  - serving/testing/light
  - serving/testing/strict
---

<!-- target: serving -->
## Strategi Testing Serving Standar (Produksi)
Memverifikasi mekanisme transfer DWH ke Serving Store pada database container sungguhan sebelum kode dirilis:
- **Integration Test Atomic Swap / Staging-Merge:** jalankan loader dua kali terhadap Postgres/ClickHouse/Redis container lokal untuk memverifikasi bahwa data baru menggantikan data lama secara idempoten tanpa menyisakan tabel staging liar.
- **Uji Gerbang Rekonsiliasi:** simulasikan ketidaksesuaian row count atau total agregat antara staging dan mart sumber, lalu pastikan loader **membatalkan swap** (tidak menimpa tabel produksi aktif).
- **Uji Migrasi DDL Serving (bila migration-managed):** jalankan migrasi dari nol pada container kosong dan pastikan seluruh index dan constraint terbentuk bersih.

<!-- checklist -->
- [ ] Integration test pada container DB lokal memverifikasi atomic swap atau staging-merge idempoten
- [ ] Test negatif rekonsiliasi memverifikasi swap dibatalkan bila jumlah baris atau sum tidak cocok

<!-- target: git -->
## Gerbang CI Testing Serving (Standar)
- Jalankan integration test Serving (memakai service container Postgres/Redis/DuckDB lokal) pada setiap PR yang mengubah `serving/` atau skrip migrasi Serving.

<!-- checklist -->
- [ ] CI PR menjalankan integration test loader dan validasi migrasi Serving secara otomatis
- [ ] Kegagalan uji rekonsiliasi atau DDL Serving memblokir merge PR
