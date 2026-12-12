---
id: serving/retention/rolling-hot-window
domain: serving
group: retention
title: Rolling Hot-Window Retention
description: Serving hanya menyimpan jendela data panas (misalnya 90 hari atau 12-24 bulan terakhir) dengan pembersihan partisi kadaluarsa otomatis, sementara histori penuh tetap di DWH.
order: 41
conflicts:
  - serving/retention/full-history
---

## Kebijakan Retensi Serving: Rolling Hot Window

Serving Layer hanya menyimpan jendela data panas (*hot window*, misalnya 90 hari, 12 bulan, atau 24 bulan terakhir sesuai `SERVING_SPEC.md`) agar ukuran database Serving tetap ramping, index muat di memori (RAM), dan latensi query App/BI selalu rendah. Histori penuh tetap disimpan di DWH atau Object Storage arsip.

### Aturan Wajib (Do)

1. **Konfigurasi Jendela Retensi Eksplisit:** Simpan durasi retensi (mis. `RETENTION_DAYS` atau `RETENTION_MONTHS`) di konfigurasi per tabel/grup sesuai `SERVING_SPEC.md`, bukan angka acak yang di-hardcode tersebar di banyak skrip.
2. **Pembersihan via `DROP`/`DETACH PARTITION`, Bukan `DELETE` Massal:**
   - Tabel berretensi rolling **wajib dipartisi berdasarkan tanggal** (harian/bulanan).
   - Kedaluwarsa data dilakukan lewat `ALTER TABLE ... DETACH PARTITION CONCURRENTLY` lalu `DROP TABLE` (PostgreSQL) atau `ALTER TABLE ... DROP PARTITION` / `TTL` (ClickHouse) agar tidak menimbulkan bloat, lock panjang, dan lonjakan WAL.
3. **Verifikasi Arsip DWH Sebelum Purge:** Job pembersihan partisi kadaluarsa hanya boleh menjatuhkan partisi setelah memastikan data periode tersebut tetap aman di DWH/arsip dan tidak termasuk dalam jendela *late-arriving* yang sedang direvisi.
4. **Transparansi Batas Tanggal ke Konsumen:** Ekspos tanggal minimum data tersedia (`min_available_date` / `retention_window_days`) di metadata `serving_sync_status` atau respons Data API agar UI/BI membatasi date-picker dan memberi informasi jelas jika pengguna meminta periode di luar hot window.
5. **Tabel Dimensi Tidak Ikut Terhapus:** Kebijakan rolling hot window hanya berlaku pada tabel fakta/event berbasis waktu; tabel dimensi referensi (`dim_*`) dan ringkasan agregasi tahunan (jika dibutuhkan) tetap dipertahankan utuh.

### Larangan Keras (Don't)

- **Dilarang menjalankan `DELETE FROM serving.fact_* WHERE event_date < ...` secara massal** pada tabel besar tanpa partisi (memicu table bloat parah dan autovacuum storm).
- **Dilarang menjatuhkan partisi aktif atau partisi yang masih masuk jendela sliding-window re-sync** (mis. H-7 atau H-30).
- **Dilarang mengembalikan hasil kosong yang menyesatkan tanpa batas retensi yang jelas** ketika App/BI melakukan query melewati batas hot window.

### Contoh Pola Detach & Drop Partisi Aman (PostgreSQL)

```sql
-- Jalankan per partisi kadaluarsa di luar blok transaksi tunggal
ALTER TABLE serving.fact_orders
  DETACH PARTITION serving.fact_orders_2024_01 CONCURRENTLY;

DROP TABLE IF EXISTS serving.fact_orders_2024_01;
```

<!-- checklist -->
- [ ] Tabel fakta berretensi rolling dipartisi berbasis waktu dan dibersihkan via `DETACH/DROP PARTITION` (atau `TTL` native), bukan `DELETE` massal.
- [ ] Durasi retensi setiap tabel dikonfigurasi secara eksplisit sesuai `SERVING_SPEC.md` dan tidak menimpa/menghapus tabel dimensi referensi.
- [ ] Metadata batas tanggal tersedia (`min_available_date`) diekspos agar konsumen App/BI mengetahui batas jendela data panas.
