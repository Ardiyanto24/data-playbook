---
id: consumption/testing/light
domain: consumption
group: testing
title: "Testing Consumption Ringan (MVP)"
description: "Smoke test terhadap curated view kontrak atau endpoint Data API utama untuk memastikan skema dan respons dasar valid."
order: 50
conflicts:
  - consumption/testing/standard
  - consumption/testing/strict
---

## Strategi Testing Consumption Ringan (MVP)
Verifikasi cepat agar lapisan konsumsi tidak pecah saat terjadi perubahan di Serving Layer:
- **Smoke Test Curated View:** jalankan query `SELECT` terbatas (`LIMIT 10`) pada setiap view kontrak untuk memastikan tidak ada error kolom hilang atau tipe berubah.
- **Smoke Test Data API (bila aktif):** uji status `200 OK`, format JSON respons, dan validasi parameter filter dasar pada endpoint utama.

<!-- checklist -->
- [ ] Seluruh curated view kontrak lulus smoke query tanpa error kolom atau tipe data
- [ ] Endpoint Data API utama (bila aktif) mengembalikan status 200 dan struktur payload sesuai kontrak
