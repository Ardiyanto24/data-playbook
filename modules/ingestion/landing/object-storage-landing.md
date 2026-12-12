---
id: ingestion/landing/object-storage-landing
domain: ingestion
group: landing
title: Object Storage Landing Zone (S3 / GCS / MinIO)
description: Pendaratan data sebagai file immutable (Parquet/NDJSON) berpartisi Hive di Object Storage sebelum dimuat atau dibaca oleh DWH/Lakehouse
order: 61
provides:
  - landing:object-storage
conflicts:
  - ingestion/landing/direct-dwh-raw
---

<!-- target: ingestion -->
## Zona Pendaratan: Object Storage Landing (Immutable Files)

Data hasil ekstraksi mendarat terlebih dahulu sebagai berkas immutable di Object Storage (S3, GCS, atau MinIO) sebelum dibaca/dimuat ke DWH, sehingga ingestion terlepas (*decoupled*) dari ketersediaan DWH dan mendukung *replay* murah kapan saja:

1. **Struktur Path Kanonis & Partisi Hive:**
   - Wajib gunakan konvensi prefix seragam dan deterministik di seluruh sumber:
     ```text
     s3://<bucket>/raw/<source>/<resource>/dt=YYYY-MM-DD/batch_<batch_id>_part_<0000>.parquet
     ```
   - Gunakan tanggal berbasis **UTC** untuk `dt=YYYY-MM-DD` (atau `dt=YYYY-MM-DD/hr=HH` bila cadence tinggi per jam/sub-jam).
   - Pisahkan prefix untuk data karantina (`quarantine/<source>/<resource>/dt=YYYY-MM-DD/`) dan area staging upload sementara (`_tmp/`).

2. **Format Berkas, Ukuran File & Atomic Publish:**
   - Utamakan **Parquet (kompresi ZSTD atau Snappy)** untuk data terstruktur/semi-terstruktur, atau **NDJSON terkompresi gzip/zstd** bila menyimpan payload JSON mentah yang sangat bervariasi.
   - Hindari *small files* (jangan menulis 1 file per baris atau ribuan file < 1 MB per batch); gabungkan chunk ke ukuran berkas target yang sehat (mis. 16 MB – 256 MB sesuai volume sumber).
   - **Atomic Publish & Idempotency:** tulis berkas terlebih dahulu dengan nama unik berbasis `_batch_id` (atau di prefix `_tmp/`), verifikasi ukuran/checksum, lalu commit dengan penanda/manifest batch atau overwrite partisi secara bersih agar reader DWH tidak pernah membaca file setengah jadi.

3. **Immutability & Replayability:**
   - File yang sudah dipublikasikan di prefix `raw/` bersifat **immutable** — jangan memodifikasi isi file di tempat; perbaikan dilakukan dengan menulis batch/revisi partisi baru sesuai kebijakan write disposition.

<!-- checklist -->
- [ ] Seluruh file landing mengikuti struktur prefix kanonis `raw/<source>/<resource>/dt=YYYY-MM-DD/` berbasis UTC dengan format terkompresi (Parquet/NDJSON zstd/gzip)
- [ ] Ukuran file dikendalikan untuk mencegah *small files* dan penulisan memakai pola staging/atomic publish agar reader tidak membaca file parsial
- [ ] Setiap berkas landing menyertakan kolom audit `_ingested_at`, `_source`, `_resource`, `_batch_id` serta mendukung replay penuh tanpa menarik ulang ke sistem sumber

<!-- target: warehouse -->
## Konsumsi Landing Zone Object Storage di Warehouse

1. **Pembacaan Terpartisi & Anti Full-Bucket Scan:**
   - Lapisan Bronze/Staging DWH wajib membaca Object Storage menggunakan **partition pruning** (filter `dt=...` atau manifest batch baru) melalui external table, `COPY INTO`, `read_parquet(..., hive_partitioning=true)`, atau Iceberg/Delta catalog — **dilarang** memindai seluruh bucket historis di setiap run incremental.
2. **Kontrak Metadata & Deduplikasi:**
   - Baca kolom partisi (`dt`) dan kolom audit (`_ingested_at`, `_batch_id`, `_file_name`) sebagai bagian dari definisi source/staging agar model incremental DWH dapat mendeduplikasi replay/re-sync secara deterministik.

<!-- checklist -->
- [ ] Model DWH membaca bucket landing dengan partition pruning (`dt`) atau daftar batch baru (tidak melakukan full-bucket scan setiap run)
- [ ] Metadata partisi dan audit file landing dipertahankan hingga lapisan Staging/Silver untuk menjamin deduplikasi dan lineage

<!-- target: ops -->
## Operasional & Lifecycle Storage: Object Storage Landing

1. **Versioning, Enkripsi & Least-Privilege IAM:**
   - Aktifkan **server-side encryption (SSE)** dan **bucket versioning** pada bucket landing produksi; batasi akses extractor hanya pada izin tulis ke prefix `raw/<source>/` miliknya (`PutObject` scoped, tanpa `DeleteBucket` atau akses lintas-sumber).
   - Konfigurasikan **TLS** wajib untuk seluruh trafik ke S3/GCS/MinIO dan pastikan bucket tertutup penuh dari akses publik (*Block Public Access*).
2. **Lifecycle Tiering & Pembersihan `_tmp/`:**
   - Pasang **lifecycle rule** otomatis untuk:
     - Menghapus *incomplete multipart uploads* dan file di prefix `_tmp/` setelah 1–3 hari.
     - Memindahkan file `raw/` lama ke kelas penyimpanan dingin/arsip (mis. S3 Standard-IA/Glacier, GCS Nearline/Coldline) atau menghapus sesuai kebijakan retensi data proyek agar biaya storage terkendali.

<!-- checklist -->
- [ ] Bucket landing mengaktifkan enkripsi, block public access, bucket versioning, dan IAM policy scoped per prefix sumber
- [ ] Lifecycle rule otomatis aktif untuk membersihkan `_tmp/` / incomplete multipart uploads serta menerapkan tiering/retensi arsip pada data raw lama
