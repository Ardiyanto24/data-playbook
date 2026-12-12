---
id: warehouse/transform/pure-sql
domain: warehouse
group: transform
title: Pure SQL Scripts / Migration-Managed SQL
description: Transformasi SQL murni berversi tanpa framework tambahan dengan template parameter aman, eksekusi atomik, dan runner terstruktur
order: 62
provides:
  - transform:sql-pushdown
---

## Tool Transformasi: Pure SQL Scripts / Migration-Managed SQL

Saat menggunakan skrip SQL murni tanpa dbt/SQLMesh, disiplin struktur folder, idempotency, urutan eksekusi, dan pengujian wajib ditegakkan secara manual melalui runner yang rapi.

1. **Struktur Folder & Pemisahan DDL vs Transformasi:**
   - Pisahkan secara tegas antara:
     - `warehouse/ddl/` (atau `migrations/`): definisi tabel, partisi, index, view, dan constraint berversi (dikelola via migration tool seperti `goose`/`dbmate`/`flyway` atau skrip DDL idempoten `CREATE TABLE IF NOT EXISTS` + migrasi `ALTER` berurutan).
     - `warehouse/sql/`: skrip transformasi DML terurut berdasarkan layer dan urutan DAG (mis. `01_staging/`, `02_intermediate/`, `03_marts/`), dengan 1 file `.sql` = 1 tabel target.
     - `warehouse/tests/`: skrip SQL assertion yang mengembalikan **0 baris bila lulus** (jika mengembalikan >= 1 baris, runner wajib gagal dengan exit code non-zero).

2. **Parameterisasi, Atomisitas & Idempotency:**
   - Setiap skrip transformasi wajib menerima parameter window eksplisit (`:window_start`, `:window_end` atau `%(window_start)s`) yang disuntikkan oleh runner/orchestrator secara aman (**parameterized query** / strict date validation, anti SQL injection dari string concat liar).
   - Bungkus setiap pembaruan tabel (`DELETE` window + `INSERT`, atau `CREATE TABLE target_next ...` + `ALTER TABLE ... RENAME` swap) dalam **satu transaksi eksplisit (`BEGIN; ... COMMIT;`)** pada engine transaksional agar kegagalan di tengah tidak meninggalkan tabel setengah kosong atau duplikat.
   - Dilarang menyematkan `TRUNCATE` lalu `INSERT` di luar transaksi pada tabel mart yang sedang dibaca konsumen.

3. **Dependency Graph & SQL Assertion Runner:**
   - Definisikan urutan eksekusi model dalam manifest/daftar terstruktur (`manifest.yaml` atau DAG orchestrator), bukan mengandalkan urutan alfabetis nama file secara implisit.
   - Jalankan seluruh skrip di `warehouse/tests/` (cek `unique` PK, `not_null`, rekonsiliasi total metrik kunci) tepat setelah transformasi selesai sebagai Quality Gate wajib sebelum Serving/downstream jalan.
   - Gunakan linter SQL (`sqlfluff`) di CI untuk menegakkan gaya penulisan seragam dan mencegah syntax error sebelum menyentuh DWH.

<!-- checklist -->
- [ ] Folder `ddl/` (skema berversi), `sql/` (1 file per tabel target), dan `tests/` (SQL assertion 0-row = pass) dipisah tegas
- [ ] Skrip transformasi bersifat idempoten, memakai parameter window eksplisit (bebas `NOW()`), dan dibungkus transaksi atomik atau swap aman
- [ ] Urutan dependensi antar-skrip SQL dideklarasikan eksplisit dalam manifest/DAG, bukan urutan alfabetis implisit
- [ ] Runner menjalankan seluruh SQL assertion pasca-transformasi dan keluar dengan exit code non-zero bila ada 1 assertion pun gagal
