---
id: consumption/testing/standard
domain: consumption
group: testing
title: "Testing Consumption Standar (Produksi)"
description: "Uji kontrak view/OpenAPI (filter, pagination, auth, error handling) ditambah uji negatif hak akses role read-only (bi_reader/app_reader)."
order: 51
conflicts:
  - consumption/testing/light
  - consumption/testing/strict
---

<!-- target: consumption -->
## Strategi Testing Consumption Standar (Produksi)
Memastikan kontrak data ke App/BI stabil dan isolasi keamanan akses benar-benar ditegakkan di runtime:
- **Contract Test View & OpenAPI:** validasi setiap endpoint Data API terhadap spesifikasi OpenAPI (skema request/response, batas maksimum pagination, filter rentang tanggal, respons `400`/`401`/`403` yang rapi tanpa membocorkan raw SQL error).
- **Uji Negatif Hak Akses Role (`bi_reader` / `app_reader`):** jalankan test terhadap DB container lokal memakai kredensial role konsumen dan pastikan:
  - `INSERT` / `UPDATE` / `DELETE` / `TRUNCATE` **ditolak** (`permission denied`).
  - `SELECT` ke schema `raw.*` atau tabel staging internal **ditolak**.
  - Query melampaui `statement_timeout` otomatis dibatalkan.

<!-- checklist -->
- [ ] Contract test memverifikasi filter, batas pagination, auth, dan respons error sesuai OpenAPI/view kontrak
- [ ] Uji negatif role memastikan bi_reader dan app_reader ditolak saat mencoba menulis atau membaca tabel raw/staging

<!-- target: git -->
## Gerbang CI Testing Consumption (Standar)
- Jalankan contract test OpenAPI/view dan uji negatif hak akses role pada setiap PR yang menyentuh `consumption/` atau `contracts/`.

<!-- checklist -->
- [ ] CI PR menjalankan validasi kontrak OpenAPI/view dan uji negatif hak akses konsumen
- [ ] Breaking change pada kontrak view atau OpenAPI tanpa versi baru diblokir di CI
