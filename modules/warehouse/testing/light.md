---
id: warehouse/testing/light
domain: warehouse
group: testing
title: "Testing Warehouse Ringan (MVP)"
description: "Validasi sintaks/compile SQL (dbt parse atau SQL dry-run) dan pengujian logika kalkulasi bisnis paling kritis sebelum deploy."
order: 90
conflicts:
  - warehouse/testing/standard
  - warehouse/testing/strict
---

## Strategi Testing Warehouse Ringan (MVP)
Menjaga keandalan model transformasi dengan overhead minimal pada fase MVP:
- **SQL Parse & Compile Check:** setiap perubahan model wajib lulus `dbt parse` / `dbt compile` / SQLMesh plan / dry-run sintaks sebelum commit agar tidak ada broken `ref()` atau typo kolom.
- **Uji Logika Kritis:** tulis minimal pengujian pada kalkulasi paling sensitif (mis. rumus net revenue, filter status batal/refund, atau konversi mata uang) memakai data dummy kecil lokal.
- **Verifikasi Grain Manual/Otomatis:** pastikan tidak terjadi *fan-out* (penggandaan baris setelah `JOIN`) pada tabel mart utama.

<!-- checklist -->
- [ ] Seluruh model SQL lulus parse/compile tanpa broken reference atau syntax error
- [ ] Kalkulasi bisnis paling kritis teruji terhadap data dummy sintetis tanpa fan-out baris
