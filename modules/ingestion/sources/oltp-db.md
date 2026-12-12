---
id: ingestion/sources/oltp-db
domain: ingestion
group: sources
title: Database OLTP (PostgreSQL, MySQL, SQL Server, Oracle, MongoDB)
description: Aturan penarikan aman dari database operasional/OLTP dengan read-replica, keyset pagination, proteksi transaksi panjang, dan handling delete
order: 40
---

## Sumber Data: Database OLTP

Penarikan dari database operasional produksi (PostgreSQL, MySQL, SQL Server, Oracle, MongoDB) wajib memprioritaskan keselamatan beban kerja aplikasi utama:

1. **Proteksi OLTP & Isolasi Koneksi:**
   - Arahkan koneksi ingestion ke **read-replica** apabila tersedia; jika terpaksa membaca primary, wajib jadwalkan di luar jam puncak atau batasi ukuran batch & konkurensi secara ketat.
   - Gunakan user database khusus **read-only** dengan hak `SELECT` terbatas hanya pada tabel yang diizinkan (allowlist), serta tetapkan `statement_timeout` (dan `idle_in_transaction_session_timeout`) eksplisit di level session/role.
   - **Dilarang** membuka satu transaksi panjang selama puluhan menit saat mengekstrak tabel besar (memicu *MVCC bloat* / `xmin` horizon tertahan di PostgreSQL atau *undo log bloat* di MySQL/Oracle).

2. **Query Ter-Index & Keyset Pagination (Anti `OFFSET`):**
   - **Dilarang** menggunakan `SELECT *` tanpa daftar kolom eksplisit dan **dilarang** memakai `LIMIT ... OFFSET N` pada tabel besar (biaya $O(N^2)$ semakin lambat di halaman belakang dan rawan baris terlewat/ganda).
   - Wajib gunakan **keyset/seek pagination** memakai kolom ter-index (mis. `WHERE (updated_at, id) > (:last_updated_at, :last_id) ORDER BY updated_at, id LIMIT :batch_size`) atau server-side cursor per rentang partisi waktu kecil.
   - Pada sumber non-relasional (MongoDB), gunakan filter `_id` / `updatedAt` ter-index, proyeksi kolom eksplisit, dan `batchSize` terukur tanpa mengaktifkan cursor tanpa batas waktu (*noCursorTimeout* yang bocor).

3. **Integritas Tipe, Zona Waktu & Soft/Hard Delete:**
   - Pastikan seluruh kolom timestamp dikonversi/disimpan dalam **UTC** dengan informasi zona waktu eksplisit (hindari ketergantungan pada timezone lokal session OS/DB).
   - Pertahankan kolom `NUMERIC`/`DECIMAL` sebagai presisi tetap atau string desimal saat ekstraksi (anti `FLOAT`).
   - Karena polling incremental `updated_at` **tidak menangkap hard `DELETE`**, pastikan spesifikasi sumber mencatat apakah tabel memakai soft-delete (`deleted_at`), memerlukan CDC, atau memerlukan rekonsiliasi primary key berkala.

<!-- checklist -->
- [ ] Koneksi OLTP memakai role read-only allowlist (diutamakan read-replica) dengan `statement_timeout` eksplisit dan tanpa transaksi panjang yang menahan MVCC/undo log
- [ ] Ekstraksi memakai daftar kolom eksplisit serta keyset/seek pagination ter-index (tanpa `OFFSET` pada tabel besar)
- [ ] Timestamp dinormalisasi ke UTC, nilai uang menjaga presisi `DECIMAL`, dan strategi penanganan `DELETE` (soft-delete, CDC, atau rekonsiliasi PK) ditetapkan jelas
