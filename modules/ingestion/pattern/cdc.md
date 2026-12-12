---
id: ingestion/pattern/cdc
domain: ingestion
group: pattern
title: CDC (Change Data Capture)
description: Pola penarikan event perubahan baris (INSERT/UPDATE/DELETE) dari log transaksi dengan pengurutan deterministik, penanganan delete/tombstone, dan rekonsiliasi berkala
order: 53
requires:
  - ingest:cdc-capable
---

## Pola Penarikan: Change Data Capture (CDC)

Gunakan pola CDC untuk menangkap setiap mutasi baris (`INSERT`, `UPDATE`, `DELETE`) mendekati real-time tanpa query polling berat ke tabel OLTP:

1. **Kontrak Event Perubahan & Pengurutan Deterministik:**
   - Setiap record CDC yang mendarat di raw wajib mempertahankan seluruh metadata urutan dan operasi:
     - `_cdc_op`: tipe operasi (`c` create/insert, `u` update, `d` delete, `r` initial snapshot read).
     - `_cdc_position`: posisi log monotonik (PostgreSQL LSN, MySQL GTID/binlog file+pos, atau sequence number).
     - `_cdc_source_ts`: timestamp commit di database sumber dalam **UTC**.
     - `_is_deleted`: flag boolean eksplisit (`true` bila `_cdc_op = 'd'`).
   - Pengurutan perubahan per Primary Key di downstream **wajib** menggunakan `(_cdc_position, _cdc_source_ts)`, **bukan** `_ingested_at` (karena keterlambatan jaringan atau re-delivery dapat membuat event lama masuk belakangan).

2. **Penanganan Delete, Snapshot & Schema Evolution:**
   - Event `DELETE` wajib terekam sebagai penanda hapus (*tombstone* / `_is_deleted = true`) agar tabel downstream tidak menyimpan *ghost records* yang sudah dihapus di OLTP.
   - Perubahan DDL pada tabel sumber (`ALTER TABLE ADD/DROP/TYPE`) wajib dikoordinasikan melalui proses change management agar tidak memutus deserialisasi CDC secara diam-diam.
   - Initial snapshot dan re-snapshot parsial harus menandai baris dengan `_cdc_op = 'r'` serta menggunakan batas konsisten agar tidak terjadi celah antara snapshot dan streaming log.

3. **Rekonsiliasi Periodik (CDC Drift Check):**
   - Meskipun CDC sangat andal, jalankan **job rekonsiliasi ringan berkala** (harian/mingguan, mis. bandingkan `COUNT(*)` dan checksum/sum kunci per partisi tanggal terhadap read-replica) untuk mendeteksi secara dini bila ada event terlewat akibat insiden slot/konektor.

<!-- checklist -->
- [ ] Setiap record CDC di raw menyimpan `_cdc_op`, posisi log monotonik (`_cdc_position`/LSN), `_cdc_source_ts` (UTC), dan flag `_is_deleted`
- [ ] Penanganan event `DELETE` merekam tombstone secara eksplisit dan pengurutan versi baris memakai posisi log (bukan hanya `_ingested_at`)
- [ ] Tersedia mekanisme rekonsiliasi periodik (row count / metrik kunci) antara sumber dan raw CDC untuk mendeteksi drift
