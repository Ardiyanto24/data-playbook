---
id: serving/ddl/loader-managed
domain: serving
group: ddl
title: Loader-Managed Serving DDL
description: Skrip/tool pusher membuat dan menyelaraskan struktur tabel fisik Serving secara deklaratif dari skema mart DWH dengan pagar pengaman kontrak kolom.
order: 31
conflicts:
  - serving/ddl/migration-managed
---

## Pengelolaan DDL Serving: Loader-Managed

Skrip atau tool pusher (mis. Sling, DuckDB `ATTACH`, atau Python loader deklaratif) bertanggung jawab membuat tabel fisik `*_next` dan menyelaraskan skema dari mart DWH secara otomatis, dengan pagar pengaman ketat agar perubahan skema tidak merusak konsumen hilir.

### Aturan Wajib (Do)

1. **Manifest Kontrak Kolom & Index Wajib di Git:** Meskipun DDL dijalankan otomatis oleh loader, daftar kolom wajib (*required columns*), tipe data eksplisit, primary/unique key, dan definisi index **wajib dideklarasikan di file konfigurasi/manifest versi Git** (mis. `serving/config/tables.yaml`) — bukan sepenuhnya mengandalkan inferensi tipe liar.
2. **Guard Anti-Breaking Drift Sebelum Swap:** Sebelum melakukan swap tabel `*_next` ke live, loader wajib membandingkan skema `*_next` terhadap skema live saat ini:
   - **Izinkan** penambahan kolom baru yang bersifat additive (nullable).
   - **Blokir & fail-fast** bila ada kolom yang hilang, berubah nama, atau berubah tipe secara tidak kompatibel (mis. `NUMERIC` menjadi `TEXT` atau `BIGINT` menyusut ke `INTEGER`) kecuali bendera rilis breaking eksplisit diaktifkan sesuai prosedur versioning.
3. **Re-apply Index & Grant Otomatis Pasca-Create:** Karena tabel baru dibuat ulang oleh loader pada setiap siklus full-swap, skrip loader wajib menerapkan ulang seluruh index, primary key, komentar kolom, `ANALYZE`, dan `GRANT SELECT` ke role konsumen sebelum swap dieksekusi.
4. **Pemetaan Tipe Data Deterministik:** Definisikan pemetaan tipe lintas-engine secara eksplisit (terutama uang wajib `NUMERIC(18,2)`/`DECIMAL`, bukan `DOUBLE PRECISION`, dan timestamp wajib `TIMESTAMPTZ` UTC).
5. **Lindungi View Konsumen:** Jika konsumen membaca via `VIEW`, pastikan proses `DROP`/`RENAME` tabel fisik tidak pernah memakai `CASCADE` yang menghapus view kontrak secara tidak sengaja.

### Larangan Keras (Don't)

- **Dilarang memakai `DROP TABLE ... CASCADE`** di dalam skrip loader.
- **Dilarang meneruskan kolom `FLOAT`/`DOUBLE` untuk nilai finansial** akibat auto-infer tipe dari CSV/Parquet/DWH.
- **Dilarang melakukan swap tabel baru tanpa menerapkan ulang index dan `GRANT SELECT`** untuk seluruh role konsumen aktif.

<!-- checklist -->
- [ ] Daftar kolom kontrak, tipe data eksplisit, primary key, dan index setiap tabel serving tercatat secara deklaratif di repositori Git.
- [ ] Loader menjalankan pre-swap schema diff check dan gagal otomatis jika terjadi penghapusan kolom atau perubahan tipe data yang breaking.
- [ ] Proses pembuatan tabel baru oleh loader selalu menerapkan ulang index, `GRANT SELECT`, dan `ANALYZE` sebelum swap tanpa pernah memakai `DROP ... CASCADE`.
