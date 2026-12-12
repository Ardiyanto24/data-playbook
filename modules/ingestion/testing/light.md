---
id: ingestion/testing/light
domain: ingestion
group: testing
title: "Testing Ingestion Ringan (MVP)"
description: "Unit test pre-deploy ringan untuk parser, validasi field kunci, dan pemetaan payload memakai fixture sintetis bebas PII."
order: 90
conflicts:
  - ingestion/testing/standard
  - ingestion/testing/strict
---

## Strategi Testing Ingestion Ringan (MVP)
Fokus pada kecepatan iterasi MVP dengan menguji logika ekstraksi paling rawan bug sebelum kode menyentuh lingkungan produksi:
- **Unit Test Parser & Normalizer:** uji konversi tipe data, parsing tanggal/timezone UTC, dan normalisasi nilai kosong (`""` -> `NULL`) memakai fixture sintetis kecil di `tests/fixtures/` (dilarang mengambil data produksi nyata).
- **Uji Boundary Input:** pastikan response kosong, halaman terakhir pagination, atau file CSV/JSON kosong ditangani bersih tanpa crash.
- **Anti-Network di Unit Test:** unit test dilarang memanggil API eksternal atau database produksi secara langsung.

<!-- checklist -->
- [ ] Unit test parser dan normalisasi payload lulus dengan fixture sintetis bebas PII
- [ ] Kasus response kosong dan akhir pagination teruji tanpa memanggil jaringan eksternal
