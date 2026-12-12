---
id: ingestion/sources/spreadsheet-saas
domain: ingestion
group: sources
title: Spreadsheet & SaaS (Google Sheets, Airtable, ERP/CRM)
description: Penarikan data manual/semi-terstruktur dari spreadsheet dan SaaS dengan kontrak header ketat, normalisasi tipe defensif, dan proteksi terhadap edit manusia
order: 44
---

## Sumber Data: Spreadsheet & SaaS (Google Sheets, Airtable, ERP/CRM)

Spreadsheet dan aplikasi SaaS sering diubah langsung oleh pengguna non-teknis sehingga sangat rentan terhadap perubahan nama kolom, baris kosong, angka terformat lokal, dan formula error. Terapkan aturan defensif berikut:

1. **Identitas Target Stabil & Kontrak Header Eksplisit:**
   - Referensikan sumber menggunakan **ID permanen** (`spreadsheet_id` + nama tab/sheet eksplisit, `base_id` + `table_id` di Airtable, atau object API name di SaaS) — **dilarang** hanya mengandalkan nama file/dokumen yang mudah diganti nama oleh pengguna.
   - Wajib cocokkan kolom berdasarkan **nama header yang dinormalisasi** terhadap daftar kolom kontrak, **bukan berdasarkan indeks posisi kolom** (`col[0]`, `col[3]`) yang langsung rusak saat pengguna menyisipkan kolom baru di tengah sheet.
   - Tolak atau karantina sheet bila kolom wajib hilang atau header ganda terdeteksi.

2. **Normalisasi Defensif Terhadap Input Manusia:**
   - Buang baris yang 100% kosong di bagian bawah sheet serta *trim* spasi berlebih pada header dan nilai string kunci.
   - Deteksi dan tangani nilai error formula spreadsheet (`#REF!`, `#N/A`, `#DIV/0!`, `#VALUE!`, `#NAME?`) secara eksplisit sebagai bad record (fail-all atau quarantine) — **dilarang** membiarkan teks `"#REF!"` masuk diam-diam ke kolom angka atau referensi bisnis.
   - Tangani format angka/mata uang dan tanggal lokal secara ketat (mis. pemisah ribuan titik vs koma, string tanggal `DD/MM/YYYY` vs serial number Excel/Sheets) dengan parser eksplisit per kolom; jangan mengandalkan autodetect locale OS.

3. **Autentikasi Service Account & Pola Snapshot:**
   - Untuk Google Sheets/Workspace, gunakan **Service Account** dengan akses **Viewer (read-only)** khusus pada file/folder yang dibagikan eksplisit — dilarang memakai akun personal karyawan.
   - Karena spreadsheet umumnya tidak memiliki kolom `updated_at` per baris yang andal maupun log penghapusan, gunakan pola **Full Refresh (Atomic Replace)** dengan pencatatan `_ingested_at` dan `_batch_id` (atau simpan snapshot harian bila riwayat perubahan manual dibutuhkan).
   - Patuhi batas kuota API Google Sheets / Airtable (batch read seluruh rentang dalam 1 request alih-alih baca per sel/baris, plus exponential backoff untuk `429`).

<!-- checklist -->
- [ ] Referensi spreadsheet/SaaS memakai ID permanen (`spreadsheet_id`/`table_id`) dan pemetaan kolom berdasarkan nama header tervalidasi (bukan posisi indeks)
- [ ] Nilai error formula (`#REF!`, `#N/A`, `#DIV/0!`, `#VALUE!`), baris kosong, serta format tanggal/angka lokal ditangani secara defensif dan eksplisit
- [ ] Koneksi memakai Service Account/token khusus read-only (bukan akun personal), pembacaan memakai batch range read, dan strategi refresh memperhitungkan tidak adanya audit delete di spreadsheet
