---
id: warehouse/paradigm/etl
domain: warehouse
group: paradigm
title: ETL (External Compute Transform)
description: Transformasi dijalankan di compute eksternal (Python DataFrame / PySpark) sebelum hasil matang dimuat ke DWH
order: 11
requires:
  - transform:external-compute
conflicts:
  - warehouse/paradigm/elt
  - warehouse/paradigm/etlt-hybrid
---

## Paradigma ETL (Transformasi di Compute Eksternal)

Transformasi data dijalankan di lapisan compute terpisah (**Python DataFrame** atau **PySpark**) sebelum data matang dimuat ke DWH/target storage. Cocok untuk parsing kompleks, payload semi-terstruktur berat, komputasi ML/statistik, atau saat DWH memiliki batasan compute ketat.

1. **Arsitektur Pipeline ETL Deterministik:**
   - Pisahkan kode menjadi 3 tahap bersih dengan kontrak input/output jelas: `extract` (baca sumber/landing), `transform` (fungsi murni bebas side-effect), dan `load` (bulk write idempoten ke DWH).
   - Fungsi transformasi wajib **pure & unit-testable**: menerima DataFrame/batch input dan parameter window eksplisit, mengembalikan DataFrame output tervalidasi tanpa melakukan query ad-hoc ke DB produksi di tengah fungsi.
   - Validasi skema output (nama kolom, tipe data eksak, non-null key, range nilai) wajib dieksekusi **sebelum** langkah `load` menyentuh DWH.

2. **Efisiensi Memori & Bulk Load:**
   - Proses data secara **streaming/chunked** atau terpartisi per tanggal/batch; dilarang memuat seluruh riwayat tabel ke RAM sekaligus.
   - Tahap `load` wajib menggunakan mekanisme bulk (Parquet load, `COPY`, staging table + `MERGE`/`DELETE+INSERT` by partition), dilarang melakukan loop `INSERT` per baris.
   - Simpan arsip raw atau checkpoint file di object storage/landing sebelum transformasi bila sumber eksternal tidak mendukung replay historis.

3. **Anti-Pattern yang Dilarang:**
   - Mencampur kode HTTP request/DB extraction, logika bisnis Pandas/Polars, dan SQL `INSERT` dalam satu skrip monolitik tanpa batas fungsi.
   - Menggunakan tipe `float64` untuk nominal uang di DataFrame sebelum dimuat ke kolom `DECIMAL` DWH; wajib gunakan tipe `Decimal` / `Int64` minor-unit sepanjang pipeline.
   - Menimpa tabel target DWH secara non-atomik (`TRUNCATE` lalu load bertahap) sehingga konsumen membaca tabel kosong saat job ETL gagal di tengah jalan.

<!-- checklist -->
- [ ] Kode pipeline dipisah tegas ke tahap `extract`, `transform` (pure function), dan `load` idempoten
- [ ] Validasi kontrak skema dan kualitas data berjalan di compute eksternal sebelum data dimuat ke DWH
- [ ] Pemrosesan data dilakukan secara chunked/terpartisi (anti-OOM) dan load ke DWH memakai bulk protocol
- [ ] Fungsi transformasi inti memiliki unit test terisolasi dengan data fixture sintetis tanpa koneksi DWH live
