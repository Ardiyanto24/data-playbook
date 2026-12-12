---
id: serving/topology/dedicated-serving-db
domain: serving
group: topology
title: Dedicated Serving Database
description: Database Serving terpisah dari DWH untuk isolasi beban baca konsumen App/BI terhadap beban transformasi analitik berat.
order: 10
provides:
  - serving:dedicated
conflicts:
  - serving/topology/same-engine-serving-schema
  - serving/topology/multi-store-serving
---

## Topologi: Dedicated Serving Database

Serving Layer berjalan pada instance database khusus yang terpisah secara fisik maupun komputasi dari DWH (misalnya ClickHouse/DuckDB/BigQuery/Postgres DWH mendorong hasil mart ke PostgreSQL Serving tersendiri).

### Aturan Wajib (Do)

1. **Isolasi Beban Kerja Penuh:** DWH hanya menangani ingestion dan transformasi batch berat, sedangkan Dedicated Serving DB secara eksklusif melayani query baca berkonkurensi tinggi dari App, Data API, dan BI.
2. **Hanya Materialisasi Data Siap Saji:** Push hanya tabel mart/agregasi final yang memang terdaftar di `SERVING_SPEC.md`. Jangan menyalin tabel `raw.*`, `staging.*`, atau `intermediate.*` ke Serving DB.
3. **Pisahkan Kredensial Write vs Read:** Gunakan satu role khusus `serving_writer` untuk skrip pusher (hanya memiliki izin tulis ke schema staging/serving target) dan role terpisah `*_reader` (strict read-only) untuk konsumen.
4. **Transfer Kompresi & Terbatas Memori:** Saat mendorong data lintas-host/container, streaming data dalam chunk atau file Parquet/CSV terkompresi agar tidak memicu lonjakan RAM di pusher maupun disk I/O di Serving DB.
5. **Kontrol Dampak Tulis ke Pembacaan:** Atur `statement_timeout` dan `lock_timeout` singkat (mis. `5s`–`15s`) pada langkah swap DDL di Serving DB agar tidak menumpuk antrean lock di atas query baca App/BI.

### Larangan Keras (Don't)

- **Dilarang menghubungkan App/BI langsung ke DWH** bila proyek sudah menetapkan Dedicated Serving DB sebagai lapisan baca resmi.
- **Dilarang menjalankan transformasi SQL berat** (multi-join jutaan baris dari raw) di dalam Dedicated Serving DB.
- **Dilarang memakai kredensial superuser/admin** pada skrip pusher ataupun koneksi konsumen.

<!-- checklist -->
- [ ] Hanya tabel mart/serving final sesuai `SERVING_SPEC.md` yang dipush ke Dedicated Serving DB (nol tabel `raw`/`staging`).
- [ ] Kredensial `serving_writer` terpisah penuh dari kredensial `*_reader` dan tidak menggunakan superuser.
- [ ] Langkah DDL/swap pada Serving DB menyertakan `lock_timeout` untuk mencegah penumpukan antrean query baca konsumen.
