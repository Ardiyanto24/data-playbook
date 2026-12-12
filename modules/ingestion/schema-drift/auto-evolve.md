---
id: ingestion/schema-drift/auto-evolve
domain: ingestion
group: schema-drift
title: Auto-Evolve Schema Policy
description: Kebijakan evolusi skema otomatis yang menambahkan kolom baru dengan warning dan mengisi NULL pada kolom hilang, namun tetap memblokir perubahan tipe breaking
order: 71
conflicts:
  - ingestion/schema-drift/strict-fail-fast
  - ingestion/schema-drift/raw-json-envelope
---

## Kebijakan Schema Drift: Auto-Evolve Terkendali

Pipeline mengizinkan evolusi skema yang bersifat *additive* secara otomatis agar penarikan tetap berjalan saat sumber menambah atribut baru, namun tetap memasang pagar pengaman terhadap perubahan tipe yang merusak:

1. **Aturan Evolusi Otomatis (Additive Safe):**
   - **Kolom baru muncul di sumber:** secara otomatis ditambahkan ke tabel/file raw (`ALTER TABLE ADD COLUMN` / `dlt` `evolve` / schema merge Parquet) dengan tipe yang sesuai dan nullable, disertai **structured log `WARNING` + notifikasi ringan** agar tim data mengetahui kolom baru tersebut.
   - **Kolom non-kunci hilang dari payload batch:** biarkan bernilai `NULL` pada batch terkait tanpa menjatuhkan kolom lama dari tabel target, dan catat `WARNING` di log.
   - **Kolom kunci kritis hilang** (Primary Key, watermark cursor, atau `tenant_id` pada proyek multi-tenant): **tetap wajib fail-fast** karena hilangnya kunci merusak idempotency dan isolasi data.

2. **Perlindungan Terhadap Breaking Type Change:**
   - **Dilarang** secara diam-diam mengubah tipe kolom existing yang tidak kompatibel (*narrowing* atau konflik tipe, mis. `NUMERIC` -> `STRING` atau `TIMESTAMP` -> `INT`) yang mematahkan query DWH downstream.
   - Jika konflik tipe terdeteksi pada kolom existing: gagalkan job dengan alert jelas atau arahkan ke kolom/varian baru berversi (sesuai mekanisme engine seperti `dlt` variant column) disertai alert wajib agar segera direkonsiliasi di Staging/Silver.
   - Pasang **batas maksimum kolom baru per run** (mis. maksimal 20 kolom baru per batch) untuk mencegah payload korup/JSON dinamis ber-key acak meledakkan ratusan kolom sampah di tabel raw.

3. **Sinkronisasi ke Downstream DWH:**
   - Karena tabel raw dapat bertambah kolom sewaktu-waktu, model Staging/Silver di DWH wajib selalu memilih kolom secara eksplisit (`SELECT col_a, col_b`, bukan `SELECT *`) agar penambahan kolom di raw tidak secara tak terduga merusak struktur tabel mart.

<!-- checklist -->
- [ ] Penambahan kolom baru dan hilangnya kolom non-kunci ditangani otomatis (nullable + `WARNING` log/alert), sedangkan hilangnya Primary Key/watermark/tenant key tetap fail-fast
- [ ] Konflik tipe data breaking tidak menimpa/merusak kolom existing secara diam-diam dan tersedia batas pengaman terhadap ledakan kolom baru per run
- [ ] Daftar perubahan skema tercatat di log/metadata sehingga tim dapat meninjau kolom baru sebelum diekspos ke lapisan downstream
