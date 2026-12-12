---
id: serving/topology/same-engine-serving-schema
domain: serving
group: topology
title: Same-Engine Serving Schema
description: Schema khusus serving atau Materialized View di dalam engine DWH yang sama dengan isolasi role, resource, dan akses konsumen ketat.
order: 11
provides:
  - serving:same-engine
conflicts:
  - serving/topology/dedicated-serving-db
  - serving/topology/multi-store-serving
---

## Topologi: Same-Engine Serving Schema

Serving Layer ditempatkan pada schema khusus (`serving.*` atau `mart_serving.*`) atau sekumpulan Materialized View di dalam engine database yang sama dengan DWH. Pola ini efisien untuk proyek ringkas/all-in-one, namun membutuhkan batas isolasi logis yang ketat agar beban baca dan tulis tidak saling melumpuhkan.

### Aturan Wajib (Do)

1. **Pemisahan Schema & Hak Akses Mutlak:** Buat schema khusus `serving` sebagai satu-satunya antarmuka resmi bagi konsumen. Cabut (`REVOKE ALL`) akses konsumen dari schema `raw`, `staging`, `intermediate`, dan `public`.
2. **Materialized View / Tabel Terpisah dari Proses Transform:** Jangan biarkan konsumen membaca langsung tabel yang sedang di-rebuild oleh transformasi DWH. Gunakan pola `REFRESH MATERIALIZED VIEW CONCURRENTLY` (wajib memiliki `UNIQUE INDEX`) atau swap view/tabel dari schema `mart` ke `serving`.
3. **Proteksi Resource Bersama:** Karena DWH transform dan query konsumen berbagi CPU/RAM/I/O yang sama, wajib terapkan:
   - `statement_timeout` ketat pada role konsumen (mis. `15s`–`30s`) dan role transformasi.
   - Batas koneksi (`CONNECTION LIMIT`) per role agar lonjakan dashboard BI tidak menghabiskan slot koneksi pipeline DWH.
   - Penjadwalan transformasi berat di luar jam puncak bila memungkinkan, atau batasi `max_parallel_workers_per_gather` pada role analitik.
4. **Indeks Khusus Konsumen di Schema Serving:** Indeks yang dibutuhkan query App/BI hanya dipasang pada tabel/MV di schema `serving`, bukan menumpuk puluhan indeks pada tabel staging/raw yang memperlambat ingestion.

### Larangan Keras (Don't)

- **Dilarang menjalankan `REFRESH MATERIALIZED VIEW` tanpa `CONCURRENTLY`** pada MV yang sedang dibaca App/BI (memicu `ACCESS EXCLUSIVE LOCK`).
- **Dilarang memberikan izin `SELECT` pada schema `raw`/`staging`** kepada role BI atau aplikasi meskipun berada di database yang sama.
- **Dilarang mencampur DDL tabel kerja pipeline dan view kontrak publik** dalam satu schema tanpa penamaan dan kontrol izin yang tegas.

### Contoh Pola Isolasi Schema (PostgreSQL)

```sql
REVOKE ALL ON SCHEMA raw, staging, intermediate FROM bi_reader, app_reader;
GRANT USAGE ON SCHEMA serving TO bi_reader, app_reader;
GRANT SELECT ON ALL TABLES IN SCHEMA serving TO bi_reader, app_reader;
ALTER ROLE bi_reader SET statement_timeout = '20s';
ALTER ROLE bi_reader CONNECTION LIMIT 10;
```

<!-- checklist -->
- [ ] Konsumen hanya memiliki izin `USAGE` & `SELECT` pada schema `serving` (akses ke `raw`/`staging`/`intermediate` dicabut penuh).
- [ ] Pembaruan Materialized View menggunakan `CONCURRENTLY` (dengan unique index) atau swap atomik tanpa memblokir query baca.
- [ ] Role konsumen dan role pipeline memiliki batas `CONNECTION LIMIT` dan `statement_timeout` terpisah agar resource engine bersama tidak habis.
