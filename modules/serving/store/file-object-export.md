---
id: serving/store/file-object-export
domain: serving
group: store
title: File / Object Storage Export Serving
description: Menyajikan dataset matang dalam format Parquet, CSV, atau NDJSON terpartisi ke Object Storage (S3/GCS/MinIO) dengan publikasi atomik dan manifest integritas.
order: 54
provides:
  - serving-store:file-export
---

## Serving Store: File / Object Storage Export

Dataset hasil mart DWH diekspor secara terjadwal ke Object Storage (S3, GCS, atau MinIO) dalam format file terbuka (Parquet, CSV, atau NDJSON) untuk dikonsumsi oleh ML pipeline, partner eksternal, batch download, atau engine analitik hilir.

### Aturan Wajib (Do)

1. **Format Utama & Kompresi Standar:**
   - Gunakan **Apache Parquet (kompresi ZSTD atau Snappy)** sebagai format default untuk konsumen analitik/ML karena menyimpan skema, tipe data presisi (`DECIMAL`), dan hemat bandwidth.
   - Gunakan **CSV (UTF-8, RFC 4180, header eksplisit, gzip)** atau **NDJSON (.jsonl.gz)** hanya jika konsumen eksternal mensyaratkannya.
2. **Struktur Path Hive-Partitioned & Versi Kontrak:** Simpan file pada path deterministik yang menyertakan versi skema dan partisi tanggal:
   `s3://<bucket>/serving/<dataset>/v1/dt=YYYY-MM-DD/run_id=<batch_id>/part-0000.parquet`
3. **Publikasi Atomik via Manifest / `_SUCCESS`:** Jangan biarkan konsumen membaca folder yang masih setengah tertulis. Tulis seluruh file `part-*.parquet` terlebih dahulu, hitung checksum & jumlah baris, lalu tulis file manifest terakhir (`_manifest.json` berisi `dataset`, `schema_version`, `batch_id`, `synced_at_utc`, `row_count`, `files[]`, `sha256`). Konsumen hanya membaca dataset yang tercatat di manifest terbaru.
4. **Ukuran File Terukur:** Hindari *small files problem* (ribuan file < 1 MB) maupun satu file tunggal raksasa berpuluh gigabyte. Targetkan ukuran file ideal `64 MB`–`256 MB` per part file.
5. **Enkripsi, Akses Least-Privilege & Lifecycle:** Aktifkan enkripsi server-side (SSE), berikan izin baca strictly `s3:GetObject` + `s3:ListBucket` hanya pada prefix milik konsumen terkait, dan pasang aturan lifecycle untuk membersihkan run lama sesuai kebijakan retensi.

### Larangan Keras (Don't)

- **Dilarang menimpa file live in-place tanpa versioning/manifest** saat konsumen mungkin sedang mengunduhnya.
- **Dilarang membuat bucket/prefix export menjadi `public-read`**; gunakan IAM role terisolasi atau presigned URL berdurasi singkat.
- **Dilarang mengekspor kolom PII mentah** ke file export kecuali secara eksplisit diizinkan oleh kebijakan PII proyek dan terenkripsi.

<!-- checklist -->
- [ ] Export file menggunakan format standar (Parquet ZSTD/Snappy atau CSV/NDJSON sesuai kontrak) dengan struktur path terpartisi dan versi skema (`v1/`).
- [ ] Setiap siklus export mempublikasikan file `_manifest.json` (berisi `row_count`, `synced_at_utc`, daftar file, dan checksum) setelah seluruh part file selesai ditulis.
- [ ] Bucket export tidak bersifat publik, memakai akses least-privilege per prefix konsumen, dan memiliki lifecycle cleanup.
