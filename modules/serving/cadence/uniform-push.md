---
id: serving/cadence/uniform-push
domain: serving
group: cadence
title: Uniform Push Cadence
description: Seluruh tabel mart di Serving disinkronkan dalam satu gelombang seragam setelah seluruh pipeline DWH selesai dan lulus Quality Gate.
order: 20
conflicts:
  - serving/cadence/multi-cadence-push
---

## Model Jadwal Push: Uniform Push

Seluruh tabel Serving diperbarui dalam satu gelombang batch yang seragam (misalnya setiap jam atau harian) segera setelah seluruh model mart DWH selesai dibangun dan lulus Quality Gate.

### Aturan Wajib (Do)

1. **Konsistensi Global Antar-Tabel:** Karena seluruh tabel diperbarui dalam satu gelombang, lakukan tahap load ke tabel staging (`*_next`) untuk semua tabel terlebih dahulu, validasi rekonsiliasi seluruh grup, baru lakukan swap serentak (atau dalam satu blok transaksi singkat bila berada di DB yang sama) agar konsumen tidak pernah melihat campuran tabel versi baru dan versi lama.
2. **Satu Batch ID Global:** Sertakan satu `sync_batch_id` dan timestamp `_synced_at` seragam untuk seluruh tabel dalam satu gelombang push sehingga konsumen mudah memverifikasi konsistensi snapshot.
3. **Fail-Fast Sebelum Swap:** Jika salah satu tabel kritis gagal load atau gagal rekonsiliasi, tahan proses swap seluruh gelombang agar dashboard lintas-tabel tidak mengalami ketimpangan angka.
4. **Idempotent Re-run:** Menjalankan ulang gelombang push untuk `sync_batch_id` atau tanggal bisnis yang sama harus menghasilkan isi Serving yang identik tanpa duplikasi baris.

### Larangan Keras (Don't)

- **Dilarang melakukan swap tabel satu per satu tanpa guard** bila tabel-tabel tersebut saling di-`JOIN` oleh dashboard/API dan kegagalan di tengah gelombang dibiarkan setengah ter-update.
- **Dilarang memicu gelombang push baru** sebelum gelombang sebelumnya selesai (`max_active_runs = 1` / distributed lock).

<!-- checklist -->
- [ ] Seluruh tabel dalam gelombang uniform push melalui tahap staging + rekonsiliasi terlebih dahulu sebelum swap serentak.
- [ ] Seluruh tabel dalam satu gelombang mencatat `sync_batch_id` dan `_synced_at` yang seragam.
- [ ] Mekanisme anti-overlap mencegah dua gelombang push berjalan bersamaan pada tabel target yang sama.
