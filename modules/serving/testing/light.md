---
id: serving/testing/light
domain: serving
group: testing
title: "Testing Serving Ringan (MVP)"
description: "Pengujian dasar bulk loader, tipe kolom target, dan verifikasi jumlah baris pada database Serving lokal."
order: 80
conflicts:
  - serving/testing/standard
  - serving/testing/strict
---

## Strategi Testing Serving Ringan (MVP)
Memastikan proses push dari DWH ke Serving Store berjalan bersih tanpa galat tipe data pada tahap MVP:
- **Uji Pemetaan Tipe & Bulk Load:** jalankan skrip loader terhadap tabel contoh lokal untuk memverifikasi kesesuaian tipe kolom (`DECIMAL`, `TIMESTAMPTZ`, `UUID`, `JSONB`) dan jumlah baris akhir.
- **Uji Ketersediaan Metadata Freshness:** pastikan kolom atau tabel `_synced_at` terisi waktu UTC valid setelah load berhasil.

<!-- checklist -->
- [ ] Loader teruji memuat data contoh lokal tanpa error konversi tipe data
- [ ] Jumlah baris dan timestamp _synced_at terverifikasi setelah load selesai
