---
id: warehouse/paradigm/etlt-hybrid
domain: warehouse
group: paradigm
title: EtLT Hybrid (Pre-Processing Ringan + ELT Push-Down)
description: Pre-processing teknis ringan sebelum landing (parsing/Parquet/masking PII) diikuti ELT bisnis push-down di dalam DWH
order: 12
conflicts:
  - warehouse/paradigm/elt
  - warehouse/paradigm/etl
---

## Paradigma EtLT Hybrid (Pre-Processing Ringan + ELT Push-Down)

Menggabungkan **transformasi teknis ringan (`t` kecil)** sebelum/saat mendarat di DWH dengan **ELT push-down (`T` besar)** di dalam DWH untuk seluruh pemodelan dan logika bisnis.

1. **Batas Tegas `t` Kecil vs `T` Besar:**
   - **Diizinkan pada `t` kecil (Pre-Processing sebelum DWH):**
     - Konversi format file (Excel/CSV kompleks/nested JSON/XML → Parquet bertipe rapi atau NDJSON tervalidasi).
     - Enkripsi, *salted hashing*, atau pemangkasan kolom PII sensitif sebelum menyentuh storage DWH.
     - Normalisasi encoding UTF-8, perbaikan delimiter rusak, dan injeksi kolom metadata (`_ingested_at`, `_source`, `_batch_id`, `_file_name`).
     - Flattening teknis ringan atas struktur nested yang tidak efisien diparse SQL.
   - **Wajib pada `T` besar (ELT Push-Down di DWH):**
     - Seluruh aturan bisnis, deduplikasi lintas-batch, join antar-sumber, pemodelan dimensi/fakta, SCD, dan definisi KPI.

2. **Larangan Kebocoran Logika Bisnis (*No Split-Brain Logic*):**
   - Dilarang memfilter transaksi bisnis (mis. membuang status `cancelled` atau menghitung net revenue) pada tahap `t` kecil. Filter bisnis yang ditanam sebelum DWH membuat angka sulit diaudit dan tidak bisa dihitung ulang tanpa re-extract.
   - Dokumentasikan secara eksplisit di `WAREHOUSE_SPEC.md` transformasi teknis apa saja yang dilakukan pada tahap `t` kecil per sumber.

3. **Konsistensi Tipe & Reproducibility:**
   - Tahap `t` kecil wajib deterministik dan idempoten: input raw yang sama selalu menghasilkan output landing dengan skema dan hash identik.
   - Pastikan presisi tipe uang (`Decimal`/integer minor-unit) dan timestamp UTC tetap terjaga saat serialisasi ke Parquet/staging sebelum dibaca oleh engine DWH.

<!-- checklist -->
- [ ] Tahap pre-processing (`t` kecil) dibatasi ketat pada tugas teknis (parsing format, Parquet, masking PII, metadata) tanpa logika bisnis
- [ ] Seluruh join antar-sumber, aturan bisnis, dan perhitungan KPI ditempatkan terpusat di lapisan ELT SQL DWH (`T` besar)
- [ ] Pre-processing bersifat deterministik, idempoten, dan menjaga presisi timestamp UTC serta tipe angka eksak
- [ ] Batas tanggung jawab `t` kecil vs `T` besar terdokumentasi jelas agar tidak terjadi split-brain logic
