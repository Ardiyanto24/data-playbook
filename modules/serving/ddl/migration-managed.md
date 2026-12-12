---
id: serving/ddl/migration-managed
domain: serving
group: ddl
title: Migration-Managed Serving DDL
description: Skema tabel, constraint, view kontrak, dan index Serving dikelola lewat file migrasi SQL berversi (goose, dbmate, Alembic, atau Flyway) di repositori Git.
order: 30
conflicts:
  - serving/ddl/loader-managed
---

## Pengelolaan DDL Serving: Migration-Managed

Seluruh definisi tabel fisik, partisi, view kontrak, role/grant, dan index di Serving DB dikelola secara eksplisit melalui file migrasi SQL berversi (`goose`, `dbmate`, `Alembic`, atau `Flyway`) di folder `serving/migrations/`.

### Aturan Wajib (Do)

1. **DDL Berversi & Immutable di Git:** Setiap perubahan struktur tabel, penambahan index, atau pembaruan view wajib berupa file migrasi baru berurutan timestamp (`YYYYMMDDHHMMSS_deskripsi.sql`). File migrasi yang sudah diterapkan ke `staging`/`prod` dilarang diedit ulang.
2. **Pusher Dilarang Mengubah Skema:** Skrip pusher (`serving_writer`) hanya memverifikasi kecocokan skema dan memuat data ke tabel target/staging yang strukturnya sudah dijamin oleh migrasi (atau dibuat dengan `CREATE TABLE ... LIKE serving.<tbl> INCLUDING ALL`).
3. **Migrasi Zero-Downtime (Expand-Contract):**
   - Penambahan kolom baru selalu nullable atau memiliki default ringan tanpa table rewrite.
   - Penambahan index pada tabel aktif PostgreSQL wajib memakai `CREATE INDEX CONCURRENTLY` di luar blok transaksi.
   - Perubahan breaking (rename/drop kolom atau ubah tipe data) wajib melewati tahap expand (tambah kolom/view `v2`), migrasi konsumen, baru contract (hapus kolom lama) di rilis berikutnya.
4. **Migrasi Berjalan Sebelum Push:** Pada CI/CD maupun rilis manual, jalankan perintah migrasi (dengan pre-check dry-run/status) sebelum job pusher versi baru dieksekusi.
5. **Pisahkan Role Migrasi dari Role Pusher:** Gunakan role `serving_migrator` khusus untuk eksekusi DDL migrasi; cabut izin `ALTER TABLE`/`DROP TABLE` bebas dari role runtime yang tidak memerlukannya.

### Larangan Keras (Don't)

- **Dilarang menjalankan `ALTER TABLE` atau `CREATE INDEX` manual langsung di database produksi** tanpa file migrasi tercatat di Git.
- **Dilarang membiarkan skrip loader melakukan auto-drop atau mengubah tipe kolom** secara diam-diam saat skema mart DWH berubah.
- **Dilarang mengedit file migrasi historis** yang sudah pernah dijalankan di lingkungan bersama.

<!-- checklist -->
- [ ] Seluruh DDL tabel, view kontrak, index, dan grant Serving berada di file migrasi berversi di Git tanpa perubahan manual di produksi.
- [ ] Perubahan skema mengikuti pola zero-downtime (`CREATE INDEX CONCURRENTLY`, expand-contract untuk perubahan breaking).
- [ ] Skrip pusher tidak memodifikasi kontrak kolom secara sepihak dan memverifikasi kompatibilitas skema sebelum memuat data.
