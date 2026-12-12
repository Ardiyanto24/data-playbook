---
id: bridges/conventions/_core
domain: bridge
group: _core
title: Konvensi Data Lintas-Domain (Waktu, Uang, Metadata, Null)
description: Standar seragam lintas Ingestion, Warehouse, Serving, Consumption, dan Orchestration untuk penyimpanan UTC, tipe uang bebas float, kolom metadata underscore, dan semantik NULL.
order: 0
---

<!-- target: ingestion -->
## Konvensi Data Lintas-Domain (Ingestion)

Seluruh data yang masuk melalui gerbang Ingestion wajib mematuhi konvensi lintas-pipeline berikut agar tidak menimbulkan inkonsistensi di DWH maupun Serving.

### Aturan Wajib Konvensi di Ingestion
- **Timestamp UTC Eksplisit:** normalkan seluruh metadata waktu (`_ingested_at`) ke **UTC** (`TIMESTAMPTZ` / ISO-8601 berakhiran `Z`). Bila sumber mengirim waktu lokal tanpa offset, pertahankan nilai mentah + catat zona waktu sumber di metadata/SPEC agar konversi eksplisit dilakukan konsisten di Warehouse.
- **Anti-Float untuk Nilai Uang:** dilarang mengonversi nilai moneter ke tipe floating-point (`float`/`double`) di Python/JSON parser — gunakan `Decimal` atau string numerik mentah / integer minor-unit dan pertahankan kolom kode mata uang ISO-4217 (`currency_code`, mis. `IDR`, `USD`).
- **Kolom Metadata Teknis Seragam:** setiap record raw wajib menyertakan kolom sistem berawalan underscore: `_ingested_at`, `_source`, `_resource`, dan `_batch_id` (atau `_file_name` untuk file landing).
- **Tanpa Transformasi Bisnis:** jangan mengubah `""` menjadi nilai default bisnis di raw; simpan apa adanya atau tandai anomali sesuai kebijakan schema drift.

<!-- checklist -->
- [ ] Seluruh metadata waktu Ingestion (`_ingested_at`) disimpan dalam UTC ISO-8601/`TIMESTAMPTZ`.
- [ ] Nilai moneter diproses menggunakan `Decimal`/string presisi/integer minor-unit (tanpa `float`) dan kolom metadata teknis menggunakan awalan underscore (`_ingested_at`, `_source`, `_batch_id`).

<!-- target: warehouse -->
## Konvensi Data Lintas-Domain (Warehouse)

Warehouse bertindak sebagai lapisan standardisasi tunggal untuk zona waktu, tipe moneter, metadata audit, dan semantik `NULL`.

### Aturan Wajib Konvensi di Warehouse
- **Penyimpanan UTC & Konversi Zona Waktu Bisnis:** seluruh kolom `*_at` disimpan dalam **UTC** di Bronze/Silver/Core. Konversi ke zona waktu bisnis (mis. `Asia/Jakarta` / WIB untuk partisi tanggal laporan `order_date_local`) dilakukan eksplisit dan terdokumentasi di Mart/Gold menggunakan fungsi timezone standar (bukan `+ INTERVAL '7 hours'` hardcode tanpa penamaan jelas).
- **Uang & Presisi Wajib:** dilarang keras memakai `FLOAT`/`DOUBLE`/`REAL` untuk angka moneter, pajak, diskon, maupun kuantitas finansial — wajib `DECIMAL(18, 2)` / `NUMERIC` atau integer minor-unit disertai `currency_code` ISO-4217.
- **Standarisasi Null Semantics di Staging/Silver:** ubah string kosong `""`, whitespace-only (`TRIM(col) = ''`), dan sentinel string (`'N/A'`, `'null'`, `'-'`) menjadi SQL `NULL` secara konsisten sejak lapisan Staging/Silver menggunakan `NULLIF(TRIM(col), '')`.
- **Metadata Teknis:** pertahankan kolom audit berawalan underscore (`_ingested_at`, `_batch_id`, `_transformed_at`) pada layer mentah/inti dan gunakan `snake_case` murni di seluruh nama tabel dan kolom.

<!-- checklist -->
- [ ] Seluruh timestamp inti tersimpan dalam UTC dan konversi tanggal bisnis lokal dilakukan eksplisit di lapisan Mart/Gold.
- [ ] Seluruh kolom moneter menggunakan `DECIMAL`/`NUMERIC` atau integer minor-unit (nol `FLOAT`/`DOUBLE`) serta string kosong dinormalisasi ke `NULL` di Staging/Silver.

<!-- target: serving -->
## Konvensi Data Lintas-Domain (Serving)

Serving Store wajib menjaga konsistensi tipe data, metadata kesegaran, dan konvensi waktu yang ditetapkan dari Warehouse.

### Aturan Wajib Konvensi di Serving
- **Presisi Moneter Tetap Utuh:** skema tabel Serving wajib mempertahankan `NUMERIC`/`DECIMAL` atau integer minor-unit persis seperti Mart DWH (dilarang menurunkan ke `DOUBLE PRECISION`/`FLOAT` saat loader membuat tabel).
- **Metadata Kesegaran Seragam:** setiap tabel/mart yang di-push ke Serving wajib menyertakan kolom `_synced_at` (UTC) atau memperbarui tabel kontrol `serving_sync_status` secara atomik setelah swap/load sukses.
- **Konsistensi Waktu & Null:** kolom tanggal bisnis (`*_date`) dan timestamp (`*_at` UTC) tidak boleh mengubah semantik dari DWH; pertahankan `NULL` murni untuk nilai tidak tersedia (jangan isi angka `0` palsu untuk data hilang kecuali memang aturan metrik di SPEC).

<!-- checklist -->
- [ ] Skema Serving mempertahankan tipe `NUMERIC`/`DECIMAL` atau integer minor-unit tanpa konversi ke float.
- [ ] Setiap tabel Serving mengekspor metadata `_synced_at` UTC (atau entri `serving_sync_status`) secara konsisten pasca-sync.

<!-- target: consumption -->
## Konvensi Data Lintas-Domain (Consumption)

Aplikasi dan BI Tools wajib memperlakukan tipe waktu, uang, metadata, dan `NULL` secara selaras dengan Serving Layer.

### Aturan Wajib Konvensi di Consumption
- **Formatting Waktu & Mata Uang di Lapisan Presentasi:** BI dashboard dan Data API mengonsumsi timestamp UTC + kolom tanggal bisnis lokal dari Serving secara konsisten; pada OpenAPI JSON, kirim timestamp dalam ISO-8601 UTC (`2025-05-01T00:00:00Z`) dan kirim nilai uang sebagai string desimal atau integer minor-unit + `currency_code` (hindari IEEE-754 float JSON untuk angka finansial besar).
- **Ekspos Kesegaran Data:** tampilkan `_synced_at` pada header/metadata respons API atau footer dashboard BI agar pengguna selalu mengetahui posisi data terbaru.
- **Penanganan `NULL` Eksplisit:** kontrak view/OpenAPI wajib mendokumentasikan field `nullable: true` secara jujur; hindari menyamarkan `NULL` menjadi `0` atau `""` di layer API tanpa alasan bisnis yang tertulis di `CONSUMPTION_SPEC.md`.

<!-- checklist -->
- [ ] Respons API dan konfigurasi BI memakai timestamp UTC ISO-8601 serta menjaga presisi nilai uang (string desimal / minor-unit, bukan float mentah).
- [ ] Metadata kesegaran (`_synced_at`) diekspos ke konsumen dan nilai `NULL` ditangani eksplisit sesuai kontrak.

<!-- target: orchestration -->
## Konvensi Data Lintas-Domain (Orchestration)

Parameter waktu, identitas batch, dan log eksekusi orchestrator wajib mengikuti konvensi lintas-domain agar mudah ditelusuri ujung ke ujung.

### Aturan Wajib Konvensi di Orchestration
- **UTC di Seluruh Schedule & Window:** seluruh ekspresi cron, `logical_date`, `partition_key`, dan parameter `--start-at`/`--end-at` yang dikirim ke task Ingestion, Warehouse, maupun Serving wajib dalam **UTC**.
- **Propagasi `_batch_id` / `run_id`:** orchestrator meneruskan `run_id` / `batch_id` deterministik ke setiap tahap pipeline sehingga baris di `raw`, `mart`, dan `serving` dapat dilacak kembali ke run eksekusi persisnya.

<!-- checklist -->
- [ ] Seluruh jadwal, partisi, dan argumen window yang dikirim orchestrator menggunakan zona waktu UTC.
- [ ] Orchestrator meneruskan `run_id` / `_batch_id` yang konsisten ke tahap Ingestion, Warehouse, dan Serving.
