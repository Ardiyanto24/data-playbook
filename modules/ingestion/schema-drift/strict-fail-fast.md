---
id: ingestion/schema-drift/strict-fail-fast
domain: ingestion
group: schema-drift
title: Strict Fail-Fast Schema Policy
description: Kebijakan skema ketat yang langsung menggagalkan job dan memicu alert ketika kolom berubah tipe, bertambah tak terduga, atau hilang
order: 70
conflicts:
  - ingestion/schema-drift/auto-evolve
  - ingestion/schema-drift/raw-json-envelope
---

## Kebijakan Schema Drift: Strict Fail-Fast

Pipeline memperlakukan skema sumber sebagai kontrak keras; setiap penyimpangan skema harus menghentikan proses sebelum data rusak menyentuh zona raw/DWH:

1. **Definisi Kontrak Skema Eksplisit di Git:**
   - Setiap `(source, resource)` wajib memiliki definisi skema eksplisit di repositori (Pydantic model, JSON Schema, Pandera, PyArrow `Schema`, atau DDL/SQL contract terversi) yang mencantumkan nama kolom, tipe data, dan nullability kolom kunci.
   - **Dilarang** memakai `autodetect` / `inferSchema=True` tanpa verifikasi terhadap kontrak skema yang tersimpan.

2. **Deteksi Drift di Awal Batch (Fail-Fast):**
   - Sebelum menulis satu baris pun ke target, validator ingestion wajib memeriksa kesesuaian skema sumber terhadap kontrak:
     - **Kolom wajib hilang** -> langsung gagalkan job (non-retryable exit code).
     - **Perubahan tipe data tidak kompatibel** (mis. `DECIMAL`/`INT` menjadi string tak valid, atau format tanggal berubah) -> langsung gagalkan job.
     - **Kolom baru tak terdaftar** -> gagalkan job secara default (kecuali eksplisit diizinkan oleh aturan *additive-only* tertulis di kontrak proyek).
   - Kembalikan exit code non-retryable dan kirim alert dengan diff skema yang jelas (`expected_columns` vs `actual_columns`, `type_mismatches`) tanpa menyertakan nilai data sensitif/PII di pesan alert.

3. **Alur Perubahan Skema Terkendali:**
   - Ketika sumber memang melakukan perubahan skema yang sah, pembaruan dilakukan secara eksplisit lewat Pull Request (perbarui definisi skema ingestion + skema target/migrasi + tes terkait) sebelum job dijalankan ulang.

<!-- checklist -->
- [ ] Setiap `(source, resource)` memiliki kontrak skema eksplisit di Git dan divalidasi sebelum tahap load (tanpa autodetect buta)
- [ ] Kolom hilang, tipe data tidak kompatibel, atau kolom tak terdaftar langsung menggagalkan job dengan exit code non-retryable dan alert diff skema yang jelas
- [ ] Pesan error/alert schema drift tidak membocorkan nilai payload PII mentah dan perubahan skema sah selalu melalui PR terversi
