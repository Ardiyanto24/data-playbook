---
id: ingestion/bad-records/fail-all
domain: ingestion
group: bad-records
title: Fail-All (Zero Partial Corrupt Data)
description: Kebijakan ketat di mana satu baris cacat membatalkan seluruh batch secara atomik untuk menjamin integritas penuh pada data transaksi atau keuangan
order: 80
conflicts:
  - ingestion/bad-records/quarantine-dlq
---

## Penanganan Data Rusak: Fail-All (Atomik per Batch)

Gunakan kebijakan `fail-all` ketika data parsial atau kehilangan satu baris pun tidak dapat ditoleransi (mis. buku besar akuntansi, settlement keuangan, tagihan, atau rekonsiliasi saldo):

1. **Validasi Sebelum Commit & Zero Partial Write:**
   - Seluruh baris dalam satu batch/window wajib divalidasi (kelengkapan kolom wajib, format tipe data, validitas angka/uang, dan aturan dasar struktural) **sebelum** swap/commit ke tabel atau prefix raw final.
   - Jika ditemukan minimal **1 baris cacat**, segera batalkan seluruh batch:
     - Jangan lakukan swap/merge dari tabel staging ke tabel raw target.
     - Jangan perbarui state/watermark `(source, resource_group)`.
     - Hapus file sementara di `_tmp/` atau rollback transaksi staging agar tidak meninggalkan residu data parsial.

2. **Diagnostik Error yang Cepat Ditindaklanjuti:**
   - Sebelum mengakhiri proses dengan exit code non-retryable, catat ringkasan diagnostik ke structured log (dan alert): `source`, `resource`, `batch_id`, jumlah total baris cacat terdeteksi (atau posisi baris pertama yang gagal bila mode stop-on-first-error), nama kolom bermasalah, serta kode alasan validasi.
   - **Dilarang** mencetak isi penuh baris sensitif/PII ke pesan log atau alert; cukup tampilkan identifier teknis (`_record_id` / `_file_row_number`) dan jenis pelanggaran tipe/format.

3. **Pemulihan Tanpa Duplikasi:**
   - Karena commit dan pembaruan watermark dibatalkan secara atomik, setelah data di sumber diperbaiki (atau parser diperbarui lewat PR), menjalankan ulang window yang sama bersifat aman dan bersih 100%.

<!-- checklist -->
- [ ] Validasi seluruh batch selesai sebelum commit/swap sehingga 1 baris cacat membatalkan keseluruhan batch tanpa meninggalkan data parsial
- [ ] State/watermark tidak diperbarui saat batch gagal dan sisa staging/`_tmp/` dibersihkan atau di-rollback
- [ ] Structured log & alert mencatat identifier teknis baris gagal (`_record_id`/`_file_row_number`) serta alasan error tanpa membocorkan nilai PII mentah
