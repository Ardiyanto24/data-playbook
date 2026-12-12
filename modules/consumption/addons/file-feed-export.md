---
id: consumption/addons/file-feed-export
domain: consumption
group: addons
title: Scheduled & On-Demand File Feed Export
description: Standar pengiriman dan unduhan data massal dalam format CSV, Excel, atau Parquet via presigned URL berdurasi singkat, SFTP, atau asynchronous export job yang aman anti-OOM dan anti-CSV injection.
order: 42
---

## Add-On Consumption: File Feed & Bulk Export

Konsumen (pengguna bisnis, tim finance, atau partner eksternal) membutuhkan unduhan file massal (CSV, Excel `.xlsx`, atau Parquet) secara terjadwal (*file feed*) maupun *on-demand* dari aplikasi/portal tanpa membebani jalur API sinkron.

### Aturan Wajib (Do)

1. **Asynchronous Job untuk Export Besar (Anti-Blocking API):** Untuk permintaan ekspor on-demand di aplikasi/API (> `5.000` baris), **wajib** jalankan secara asinkron (antrean worker background → tulis streaming ke Object Storage → kembalikan status `completed` + presigned URL), bukan men-stream ratusan ribu baris secara sinkron menahan koneksi HTTP worker.
2. **Streaming Generation Anti-OOM & Batas Ukuran:**
   - Bangun file CSV/Parquet/XLSX secara **streaming chunk-by-chunk** (mis. `COPY TO STDOUT` / server-side cursor + streaming writer) agar worker tidak OOM.
   - Tetapkan batas keras rentang tanggal dan maksimum baris per permintaan on-demand (mis. maksimal 90 hari atau 100 ribu baris untuk `.xlsx`; arahkan dataset lebih besar ke CSV terkompresi `.csv.gz` atau Parquet).
3. **Distribusi Aman (Presigned URL Singkat / SFTP Terisolasi):**
   - File hasil export disimpan di bucket privat (enkripsi SSE) dengan path terisolasi per `tenant_id` / `export_job_id`, disertai **lifecycle auto-delete** (mis. hapus otomatis setelah 24 jam–7 hari untuk on-demand).
   - Berikan akses unduh melalui **Presigned URL berumur singkat** (`<= 15 menit`) setelah memverifikasi kepemilikan `tenant_id` & hak akses pengguna, atau kirim via SFTP ber-SSH key (bukan password lemah) + checksum SHA-256 untuk partner terjadwal.
4. **Sanitasi Formula Injection (CSV/Excel Injection):** Untuk kolom teks bebas dari input pengguna yang diekspor ke CSV/Excel, sanitasi nilai yang diawali karakter formula berbahaya (`=`, `+`, `-`, `@`, `\t`, `\r`) agar tidak mengeksekusi macro/formula jahat saat dibuka di aplikasi spreadsheet.
5. **Audit Trail & Metadata File:** Catat setiap permintaan dan pengiriman export di log audit (`requester_id`, `tenant_id`, `dataset`, `filter_window`, `row_count`, `synced_at_utc`, `created_at_utc`) dan sertakan timestamp UTC / periode laporan pada nama file deterministik (contoh: `sales_report_2026-03_synced20260401T0105Z.csv.gz`).

### Larangan Keras (Don't)

- **Dilarang menyimpan file export di bucket publik** atau membuat URL unduhan statis tanpa otorisasi dan tanpa kadaluarsa.
- **Dilarang memuat jutaan baris ke memori DataFrame/openpyxl non-streaming** di dalam proses web server utama Data API.
- **Dilarang mengekspor kolom PII mentah atau melintasi batas `tenant_id`** pada job export background (konteks `tenant_id` wajib diteruskan dan diverifikasi ulang saat worker mengeksekusi query).

<!-- checklist -->
- [ ] Export on-demand berukuran besar diproses secara asinkron dengan streaming anti-OOM, batas baris/rentang tanggal eksplisit, dan tetap menegakkan isolasi `tenant_id`.
- [ ] File export disimpan di bucket privat dengan auto-cleanup lifecycle dan hanya dibagikan melalui presigned URL berdurasi singkat (`<= 15 menit`) atau SFTP ber-SSH key.
- [ ] Output CSV/Excel men-sanitasi potensi formula injection (`=`, `+`, `-`, `@`) dan seluruh aktivitas export tercatat di audit log bersama `_synced_at`.
