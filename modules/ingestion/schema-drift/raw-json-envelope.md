---
id: ingestion/schema-drift/raw-json-envelope
domain: ingestion
group: schema-drift
title: Raw JSON Envelope (Schema-on-Read)
description: Penyimpanan payload sumber mentah utuh di dalam kolom JSON/JSONB/VARIANT disertai metadata kunci dan audit, lalu di-parse dan divalidasi di DWH
order: 72
conflicts:
  - ingestion/schema-drift/strict-fail-fast
  - ingestion/schema-drift/auto-evolve
---

<!-- target: ingestion -->
## Kebijakan Schema Drift: Raw JSON Envelope

Gunakan pola Raw JSON Envelope ketika sumber data (terutama API eksternal, API marketplace, atau webhook) sering mengubah struktur field, nested object, atau tipe data tanpa pemberitahuan sebelumnya:

1. **Struktur Envelope Tetap & Tahan Drift:**
   - Alih-alih memecah puluhan kolom dinamis di tahap ingestion, simpan setiap record dalam skema tabel/file berstruktur tetap (*fixed envelope*):
     - `_record_id` (atau primary key string yang diekstrak dari payload untuk dedup/merge)
     - `_source_updated_at` (timestamp UTC dari sumber bila ada, sebagai watermark/ordering key)
     - `_payload` (kolom `JSONB` / `JSON` / `VARIANT` / `String` JSON valid yang menyimpan 100% payload mentah asli tanpa modifikasi)
     - `_payload_hash` (opsional SHA-256 payload untuk deteksi perubahan isi secara cepat)
     - Kolom audit standar: `_ingested_at` (UTC), `_source`, `_resource`, `_batch_id` (atau `_file_name`).
   - Pastikan hanya field pembungkus minimum (`_record_id`, `_source_updated_at`) yang diekstrak saat ingestion; seluruh atribut bisnis lainnya tetap utuh di `_payload`.

2. **Validasi Minimum di Gerbang Ingestion:**
   - Meskipun skema dalam `_payload` fleksibel, ingestion **tetap wajib memvalidasi**:
     - `_payload` adalah objek JSON valid (bukan string terpotong/HTML error page).
     - `_record_id` (kunci entitas) tidak kosong/NULL.
     - Batas ukuran maksimum per record terjaga agar tidak melebihi limit baris/kolom engine DWH.
   - **Dilarang** mengubah tipe angka/uang di dalam `_payload` menjadi float saat re-serialisasi JSON (gunakan serializer yang menjaga presisi string/decimal atau simpan raw JSON bytes asli dari respons sumber).

<!-- checklist -->
- [ ] Record raw disimpan dengan skema envelope tetap (`_record_id`, `_source_updated_at`, `_payload` JSON utuh, serta kolom audit `_ingested_at`, `_source`, `_resource`, `_batch_id`)
- [ ] Gerbang ingestion tetap memvalidasi validitas JSON, keberadaan `_record_id`, dan batas ukuran payload serta tidak mengubah presisi angka uang menjadi float saat serialisasi

<!-- target: warehouse -->
## Parsing & Validasi Raw JSON Envelope di Warehouse

1. **Parsing Terpusat Hanya di Lapisan Staging / Silver:**
   - Seluruh ekstraksi field dari `_payload` (`JSONExtract*`, `->>`, `JSON_VALUE`, `PARSE_JSON`) **wajib** dilakukan hanya satu kali di model Staging/Silver 1:1 per sumber — **dilarang** melakukan parsing JSON mentah berulang-ulang di model Intermediate, Mart, atau Serving.
   - Wajib lakukan **explicit casting** untuk setiap field hasil ekstrak: konversi nilai uang ke `DECIMAL`/`NUMERIC`, timestamp ke `UTC`, string kosong `""` ke `NULL`, serta gunakan *safe cast* (`TRY_CAST` / `SAFE_CAST` / `toDecimalOrNull`) disertai data quality test untuk mendeteksi nilai tak terduga.
2. **Deteksi Perubahan Field di Downstream:**
   - Pasang test `not_null` / `accepted_values` / schema check pada kolom penting hasil ekstraksi di Staging agar apabila penyedia API diam-diam mengganti nama field di dalam `_payload`, pipeline transformasi segera menangkap kolom yang mendadak menjadi 100% `NULL` sebelum masuk ke Mart/Serving.

<!-- checklist -->
- [ ] Ekstraksi field dari `_payload` terpusat hanya di lapisan Staging/Silver (tidak ada parsing JSON berulang di Mart/Serving) dengan explicit casting (`DECIMAL` untuk uang, `UTC` untuk timestamp)
- [ ] Data quality test aktif pada kolom kritis hasil parsing untuk mendeteksi field yang berubah nama atau mendadak menjadi `NULL` di dalam JSON sumber
