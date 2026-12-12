---
id: ingestion/pattern/full-refresh
domain: ingestion
group: pattern
title: Full Refresh / Snapshot
description: Pola tarik penuh atau snapshot periodik dengan atomic swap, pengaman anti-empty-overwrite, dan batas kelayakan volume
order: 50
---

## Pola Penarikan: Full Refresh / Snapshot

Gunakan Full Refresh untuk tabel referensi/dimensi kecil–menengah, spreadsheet manual, atau endpoint sumber yang tidak menyediakan watermark perubahan maupun penanda delete:

1. **Atomic Replace (Dilarang Non-Atomic Truncate):**
   - **Dilarang** mengosongkan tabel raw target lalu mengisi ulang di luar transaksi (jika proses gagal di tengah jalan, data raw hilang atau setengah terisi).
   - Alur wajib untuk overwrite: muat seluruh data baru ke tabel/prefix staging sementara (`raw._stg_<resource>_<batch_id>`) -> verifikasi jumlah baris & skema -> lakukan **atomic swap** (`BEGIN; DROP/RENAME ...; COMMIT;` atau atomic partition/manifest pointer switch di object storage).
   - Jika riwayat harian dibutuhkan (mis. memantau perubahan harga/stok/status harian tanpa audit log di sumber), gunakan mode **Daily Snapshot** dengan kolom partisi `snapshot_date=YYYY-MM-DD` (idempoten per `snapshot_date` lewat partition overwrite).

2. **Pengaman Anti-Empty-Overwrite & Volume Drop Guard:**
   - Pasang validasi sebelum swap: jika hasil ekstraksi **0 baris** padahal tabel sebelumnya memiliki data (atau jumlah baris turun drastis melebihi ambang batas wajar proyek, mis. > 50% tanpa flag konfirmasi `--allow-empty`), **batalkan swap** dan picu alert agar gangguan sementara di API/sumber tidak menghapus seluruh data raw.

3. **Batas Kelayakan Volume & Proteksi Sumber:**
   - Full refresh tetap wajib memakai streaming/chunking saat membaca & menulis (anti-OOM).
   - Evaluasi secara berkala ukuran tabel dan durasi refresh; jika tabel bertumbuh hingga melewati batas aman (mis. > 1 juta baris atau durasi > 15 menit pada OLTP produksi), migrasi resource tersebut ke `incremental-batch` atau `cdc`.

<!-- checklist -->
- [ ] Full refresh menggunakan pola staging-first + atomic swap (atau partition overwrite per `snapshot_date` untuk snapshot) tanpa risiko tabel kosong parsial saat gagal
- [ ] Pengaman anti-empty-overwrite aktif sebelum swap sehingga respons kosong/anomali dari sumber tidak menimpa data raw yang valid
- [ ] Ekstraksi full refresh tetap memakai chunking/streaming dan hanya diterapkan pada resource dengan volume & durasi yang aman bagi sistem sumber
