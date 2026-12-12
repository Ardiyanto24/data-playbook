---
id: serving/retention/full-history
domain: serving
group: retention
title: Full-History Serving Retention
description: Seluruh rentang histori dari mart DWH dipertahankan di Serving Layer dengan strategi partisi, indexing, dan kontrol pertumbuhan storage.
order: 40
conflicts:
  - serving/retention/rolling-hot-window
---

## Kebijakan Retensi Serving: Full History

Serving Layer menyimpan seluruh rentang histori bisnis yang tersedia di mart DWH (multi-tahun) agar App dan BI dapat melakukan perbandingan *Year-over-Year* (YoY) atau audit historis langsung dari Serving tanpa berpindah store.

### Aturan Wajib (Do)

1. **Partisi Waktu Wajib untuk Tabel Besar:** Setiap tabel fakta historis di Serving yang diperkirakan melampaui 10 juta baris atau 5 GB wajib dipartisi berdasarkan kolom tanggal bisnis (bulanan atau tahunan) agar query rentang terbaru melakukan *partition pruning* dan tidak memindai histori bertahun-tahun.
2. **Pisahkan Sinkronisasi Historis vs Terkini:** Meskipun seluruh histori disimpan, siklus push rutin harian/intraday tidak boleh menulis ulang seluruh histori dari tahun pertama. Gunakan strategi `partition-replace` atau `incremental-upsert` untuk jendela aktif, dan sediakan mode backfill eksplisit bila ada revisi data tahun lalu.
3. **Ringkasan Pra-Agregasi untuk Rentang Panjang:** Untuk grafik tren multi-tahun di BI/App, sediakan tabel mart agregasi bulanan/mingguan di Serving agar dashboard tidak perlu mengagregasi ratusan juta baris detail harian secara real-time.
4. **Pemantauan Pertumbuhan Disk & Bloat:** Pantau ukuran tabel, ukuran index, dan dead tuples secara berkala; jadwalkan pemeliharaan (`VACUUM ANALYZE` di Postgres / merge compaction di ClickHouse) pada partisi aktif.

### Larangan Keras (Don't)

- **Dilarang melakukan full-swap seluruh tabel histori multi-tahun setiap 15 menit atau setiap jam** yang membebani I/O dan jaringan secara sia-sia.
- **Dilarang mengizinkan query BI/API tanpa filter tanggal default** pada tabel transaksi detail multi-tahun.

<!-- checklist -->
- [ ] Tabel fakta historis besar di Serving dipartisi berdasarkan waktu dan memiliki index yang mendukung *partition pruning*.
- [ ] Push rutin hanya memperbarui jendela/partisi aktif (tidak menulis ulang seluruh histori bertahun-tahun di setiap siklus), sambil tetap mendukung backfill historis eksplisit.
- [ ] Query tren multi-tahun dilayani oleh tabel pra-agregasi atau dilengkapi filter rentang tanggal wajib.
