---
id: warehouse/paradigm/elt
domain: warehouse
group: paradigm
title: ELT (Extract-Load-Transform Push-Down)
description: Transformasi utama dijalankan push-down di dalam DWH menggunakan SQL deklaratif setelah raw data mendarat utuh
order: 10
requires:
  - transform:sql-pushdown
conflicts:
  - warehouse/paradigm/etl
  - warehouse/paradigm/etlt-hybrid
---

## Paradigma ELT (Push-Down di Dalam DWH)

Seluruh logika bisnis, cleansing, join, dan agregasi dijalankan **di dalam engine DWH** melalui SQL deklaratif; proses ingestion hanya bertugas memuat data mentah (*raw*) secara utuh dan cepat.

1. **Pemisahan Tanggung Jawab Tegas:**
   - **Ingestion (EL):** dilarang melakukan agregasi, filtering baris bisnis, lookup dimensi, atau normalisasi aturan bisnis. Simpan data mentah apa adanya di schema `raw`/`bronze` beserta kolom audit (`_ingested_at`, `_source`, `_batch_id`).
   - **Warehouse (T):** seluruh casting tipe data, deduplikasi, konversi zona waktu bisnis, pemodelan `fact`/`dim`, dan perhitungan KPI wajib ditulis sebagai model SQL berversi yang dieksekusi push-down oleh engine DWH.

2. **Keunggulan Reproducibility & Audit:**
   - Karena data mentah tersimpan utuh di DWH, koreksi bug logika bisnis cukup mengubah model SQL lalu menjalankan ulang transformasi tanpa perlu menarik ulang API/DB sumber.
   - Setiap aturan transformasi wajib berbentuk **deklaratif** (`SELECT` / `CREATE OR REPLACE` / `MERGE` terkelola tool) dan menghindari skrip prosedural ber-cursor/loop baris per baris (`PL/pgSQL FOR LOOP`).

3. **Anti-Pattern yang Dilarang:**
   - Menarik data dari tabel DWH ke Python di memory hanya untuk melakukan join/group-by lalu menuliskannya kembali ke DWH (*anti-egress roundtrip*).
   - Menyembunyikan logika bisnis di dalam skrip ingestion sehingga definisi metrik terpecah antara kode extractor dan model SQL DWH.
   - Menjalankan `UPDATE`/`DELETE` ad-hoc langsung ke tabel `raw` untuk memperbaiki data kotor; koreksi wajib dilakukan di lapisan transformasi downstream atau lewat tabel override/seed terdokumentasi.

<!-- checklist -->
- [ ] Lapisan ingestion hanya memuat data mentah ke `raw`/`bronze` tanpa menyisipkan logika bisnis atau agregasi
- [ ] Seluruh transformasi cleansing, join, dan metrik bisnis dieksekusi push-down via SQL deklaratif di dalam DWH
- [ ] Tidak ada roundtrip penarikan data DWH ke memori Python hanya untuk operasi yang bisa dieksekusi SQL push-down
- [ ] Data `raw` diperlakukan immutable sehingga perbaikan bug bisnis cukup menjalankan ulang transformasi SQL
