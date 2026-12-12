---
id: warehouse/testing/standard
domain: warehouse
group: testing
title: "Testing Warehouse Standar (Produksi)"
description: "SQL unit test pre-deploy (dbt unit test, SQLMesh, atau DuckDB lokal) untuk rumus bisnis, edge case NULL/timezone/refund, dan dimensi SCD."
order: 91
conflicts:
  - warehouse/testing/light
  - warehouse/testing/strict
---

<!-- target: warehouse -->
## Strategi Testing Warehouse Standar (Produksi)
Memisahkan pengujian logika SQL sebelum deploy dari pengujian runtime data quality di produksi:
- **SQL Unit Tests Deterministik:** setiap model Intermediate/Mart yang memuat logika bisnis wajib memiliki SQL unit test (`dbt` unit tests, SQLMesh unit tests, atau `pytest` + DuckDB lokal) dengan input tabel mini dan ekspektasi output eksplisit.
- **Cakupan Edge Case Wajib:** uji kasus diskon/refund/void, nilai `NULL` dan string kosong, batas pergantian hari akibat konversi UTC ke zona waktu bisnis, serta deduplikasi baris sumber ganda.
- **Uji Dimensi SCD (jika aktif):** verifikasi pembaruan atribut dimensi menghasilkan rentang `valid_from`/`valid_to` dan flag `is_current` yang tidak tumpang tindih.

<!-- checklist -->
- [ ] Model Intermediate dan Mart berlogika bisnis memiliki SQL unit test dengan input/output eksplisit
- [ ] Edge case refund/void, NULL, batas timezone, dan deduplikasi tercakup dalam unit test

<!-- target: git -->
## Gerbang CI Testing Warehouse (Standar)
- Jalankan SQL lint (`sqlfluff`), `dbt parse`/compile, dan seluruh SQL unit test pada setiap PR yang menyentuh `warehouse/`.

<!-- checklist -->
- [ ] CI PR menjalankan SQL lint, compile check, dan SQL unit test Warehouse secara otomatis
- [ ] Perubahan logika bisnis SQL wajib disertai pembaruan atau penambahan SQL unit test
