---
id: serving/testing/strict
domain: serving
group: testing
title: "Testing Serving Ketat (Production Critical)"
description: "Cakupan penuh testing standar ditambah uji rollback *_prev, uji delete propagation / ghost records, dan uji consistency group anti-lock saat query baca aktif."
order: 82
conflicts:
  - serving/testing/light
  - serving/testing/standard
---

<!-- target: serving -->
## Strategi Testing Serving Ketat (Production Critical)
Untuk Serving Layer berkonkurensi tinggi yang langsung melayani aplikasi pelanggan atau dashboard eksekutif:
- **Semua Cakupan Standar:** integration test atomic swap/staging-merge, uji negatif rekonsiliasi, dan validasi migrasi DDL.
- **Uji Rollback 1 Siklus (`*_prev`):** pastikan setelah swap selesai, tabel `*_prev` masih tersedia dan prosedur rollback mengembalikan versi sebelumnya secara atomik dalam < 1 detik.
- **Uji Ghost Records / Delete Propagation:** pada strategi incremental upsert atau partition replace, hapus/batalkan baris tertentu di sumber mart uji, jalankan sync ulang, dan verifikasi baris tersebut benar-benar hilang atau bertanda `is_deleted` di Serving.
- **Uji Consistency Group & Anti-Lock:** jalankan query `SELECT` paralel saat proses swap/partition-replace berlangsung untuk memverifikasi nol error timeout/lock dan nol *cross-table skew* antar-tabel satu grup.

<!-- checklist -->
- [ ] Uji rollback memverifikasi pemulihan ke tabel *_prev berjalan atomik tanpa kehilangan data
- [ ] Uji ghost records memastikan baris yang dihapus di DWH tidak tertinggal di Serving
- [ ] Uji konkurensi baca paralel selama sync memastikan nol partial data dan nol lock berlebihan

<!-- target: git -->
## Gerbang CI Testing Serving (Ketat)
- Wajib menjalankan integration test atomic swap, rollback `*_prev`, ghost records, dan consistency check sebagai status check wajib pada PR `serving/`.

<!-- checklist -->
- [ ] CI memblokir merge bila uji rollback, ghost records, atau consistency group Serving gagal
- [ ] Perubahan DDL Serving diverifikasi backward-compatible terhadap view konsumen di CI
