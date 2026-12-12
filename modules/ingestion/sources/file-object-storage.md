---
id: ingestion/sources/file-object-storage
domain: ingestion
group: sources
title: File & Object Storage (CSV, Excel, JSON/NDJSON, Parquet)
description: Penarikan berkas dari S3/GCS/MinIO, SFTP, atau direktori lokal dengan file manifest/checksum anti-duplikat, streaming parsing, dan proteksi tipe data
order: 42
---

## Sumber Data: File & Object Storage (CSV / Excel / JSON / Parquet)

Penarikan berbasis file (S3, GCS, MinIO, SFTP, atau share folder) rawan duplikasi berkas, file belum selesai diunggah, dan inkonsistensi format. Terapkan kontrol berikut:

1. **Deteksi Berkas Stabil & Manifest Anti-Duplikat:**
   - **Dilarang** membaca file yang masih dalam proses penulisan/upload; wajib gunakan salah satu mekanisme kestabilan berkas: file penanda (`_SUCCESS` / `.done`), atomic rename dari ekstensi `.tmp`/`.part` ke ekstensi final, atau filter usia modifikasi minimum (*settle window*).
   - Wajib pelihara **file ingestion manifest/registry** yang mencatat `(source, _file_name, file_etag_or_sha256, file_size_bytes, _batch_id, processed_at, status)`.
   - Jika berkas yang sama muncul lagi dengan checksum identik, lewati secara idempoten; jika nama sama tetapi checksum berubah (revisi/koreksi file), terapkan overwrite berdasarkan `_file_name`/`partition_date` sesuai kebijakan proyek dan catat di log.

2. **Streaming Parsing & Perlindungan Tipe Data:**
   - Wajib baca CSV/NDJSON secara **streaming/chunked** (`chunksize`, `polars.scan_csv`, `pyarrow.csv.open_csv`, atau reader baris-per-baris); **dilarang** memuat seluruh file besar ke memori sekaligus.
   - Tetapkan parameter format secara eksplisit: **encoding `UTF-8`** (tangani BOM `utf-8-sig` bila berasal dari sistem eksternal), delimiter, quote character, escape character, serta daftar representasi `NULL` (mis. `""`, `"NULL"`, `"N/A"`).
   - **Anti-Silent Corruption pada CSV/Excel:** paksa kolom kode/ID berawal angka nol (SKU, kode pos, nomor telepon, rekening) dan kolom nilai uang dibaca sebagai **string/decimal**, bukan di-infer otomatis menjadi integer/float yang menghilangkan leading zero atau merusak presisi.
   - Untuk file **Excel (`.xlsx`)**, wajib kunci nama sheet target, baris header eksplisit, dan validasi sel hasil formula/merged cell sebelum memuat ke raw.

3. **Pengarsipan & Audit Metadata Berkas:**
   - Setiap baris yang dimuat dari file wajib menyertakan kolom `_file_name` (path relatif/object key lengkap) dan bila perlu `_file_row_number` untuk penelusuran cepat jika terjadi anomali data.
   - Jangan pernah menghapus file sumber mentah secara langsung sebelum data berhasil dimuat dan diverifikasi di landing/raw; pindahkan ke prefix arsip (`archive/dt=YYYY-MM-DD/`) atau pertahankan secara immutable dengan lifecycle rule.

<!-- checklist -->
- [ ] Pembacaan file memastikan berkas sudah stabil (atomic rename / `_SUCCESS` / settle window) dan memakai manifest berbasis `_file_name` + checksum/ETag agar idempoten
- [ ] Parsing CSV/NDJSON/Excel memakai streaming/chunking, encoding `UTF-8` eksplisit, dan mencegah silent corruption pada kode ber-leading-zero serta nilai uang
- [ ] Setiap baris raw menyimpan `_file_name` dan file sumber tidak dihapus sebelum load terverifikasi sukses
