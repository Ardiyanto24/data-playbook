---
id: ingestion/cadence/uniform-cadence
domain: ingestion
group: cadence
title: Uniform Cadence (Jadwal Seragam)
description: Seluruh sumber dan entitas ingestion ditarik pada satu ritme jadwal seragam dengan urutan deterministik dan satu batas SLA
order: 30
conflicts:
  - ingestion/cadence/multi-cadence
---

## Model Jadwal Ingestion: Uniform Cadence (Jadwal Seragam)

Seluruh sumber dan tabel ditarik dalam satu siklus jadwal yang seragam (mis. setiap jam atau harian):

1. **Satu Window Eksekusi Terpadu:**
   - Seluruh resource dalam satu siklus menerima referensi jendela waktu yang konsisten (`logical_date` / `start_at` .. `end_at`) dari Orchestrator sehingga snapshot antar-tabel sumber berada pada titik potong waktu yang mudah direkonsiliasi.
   - Meskipun jadwalnya seragam, **state/watermark tetap wajib di-key per `(source, resource)`** agar ketika 1 resource gagal di tengah siklus, re-run hanya menarik ulang resource yang belum selesai atau partisi yang gagal tanpa mengulang yang sudah sukses.

2. **Kontrol Urutan & Anti-Overlap:**
   - Tetapkan urutan penarikan yang deterministik (mis. tabel master/referensi diikuti tabel transaksi, atau paralel terbatas sesuai batas koneksi sumber).
   - Wajib aktifkan pengaman anti-overlap (`max_active_runs=1` atau lock eksekusi) agar siklus baru tidak pernah berjalan bertumpuk apabila siklus sebelumnya melambat melebihi interval jadwal.

3. **Evaluasi Batas Uniform Cadence:**
   - Pantau total durasi siklus terhadap interval jadwal (jaga utilisasi durasi < 60% dari interval jadwal sebagai ruang napas retry).
   - Jika satu sumber mulai membutuhkan frekuensi jauh lebih cepat (mis. tiap 15 menit) sementara sumber lain berat/lambat (harian), migrasi ke `multi-cadence` agar tabel lambat tidak menghambat kesegaran tabel cepat.

<!-- checklist -->
- [ ] Seluruh resource dalam satu siklus menerima parameter window waktu seragam, namun state/watermark tetap terpisah per `(source, resource)`
- [ ] Pengaman anti-overlap aktif agar dua siklus jadwal yang sama tidak berjalan bersamaan saat terjadi keterlambatan
- [ ] Durasi total siklus dipantau terhadap interval jadwal dengan ruang napas memadai untuk retry
