---
id: serving/cadence/multi-cadence-push
domain: serving
group: cadence
title: Multi-Cadence Push per Consistency Group
description: Jadwal push Serving dibedakan per kelompok tabel/mart berdasarkan SLA freshness dengan consistency group dan state push terisolasi.
order: 21
conflicts:
  - serving/cadence/uniform-push
---

<!-- target: serving -->

## Model Jadwal Push: Multi-Cadence Push

Tabel Serving dibagi ke dalam beberapa kelompok jadwal (*push group*) sesuai kebutuhan freshness bisnis — misalnya ringkasan operasional tiap 15–30 menit, KPI harian tiap pagi, dan laporan rekonsiliasi keuangan H-7.

### Aturan Wajib (Do)

1. **Kelompokkan dalam Consistency Group:** Tabel-tabel yang selalu di-`JOIN` bersama oleh App atau dashboard BI **wajib ditempatkan pada `sync_group` yang sama** dan diswap bersamaan agar konsumen tidak pernah men-`JOIN` fakta terbaru dengan dimensi yang masih tertinggal.
2. **State & Watermark Per `sync_group`:** Simpan status, watermark sumber, `last_synced_at`, dan `row_count` secara independen per `sync_group` di tabel `serving_sync_status`.
3. **CLI & Entrypoint Terparameter:** Skrip pusher wajib menerima argumen grup eksplisit (mis. `push-serving --group intraday_orders --window-start ... --window-end ...`) agar tiap cadence dapat dieksekusi, di-retry, dan di-backfill secara terpisah.
4. **Isolasi Kegagalan & Lock Per Grup:** Gunakan lock berbasis `sync_group` (mis. advisory lock per grup, bukan lock global seluruh database) sehingga kegagalan grup laporan harian tidak memblokir pembaruan grup operasional 15-menitan.
5. **Freshness Jelas di Tingkat Grup/Tabel:** Ekspos `_synced_at` per tabel/grup ke konsumen agar dashboard yang menggabungkan beberapa grup menampilkan stempel waktu pembaruan masing-masing secara transparan.

### Larangan Keras (Don't)

- **Dilarang memecah tabel yang saling bergantung erat** (mis. `fact_orders` dan `dim_order_status` yang dipakai bersama dalam satu halaman) ke dua cadence berbeda tanpa toleransi null/missing key yang jelas.
- **Dilarang memakai satu file/baris state global** untuk seluruh grup cadence.
- **Dilarang menjalankan push penuh seluruh tabel** ketika yang dijadwalkan hanya grup frekuensi tinggi.

<!-- checklist -->
- [ ] Tabel yang selalu di-`JOIN` bersama dikelompokkan dalam satu `sync_group` (consistency group) dan di-swap serentak.
- [ ] State, watermark, dan lock eksekusi dikelola secara independen per `sync_group` di `serving_sync_status`.
- [ ] Entrypoint pusher menerima parameter `--group` eksplisit untuk eksekusi, retry, dan backfill terisolasi.

<!-- target: orchestration -->

## Orkestrasi Multi-Cadence Serving Push

Karena Serving diperbarui pada beberapa jadwal berbeda, orkestrator wajib memetakan dependensi dan isolasi eksekusi per `sync_group`, bukan satu task monolitik untuk seluruh Serving.

### Aturan Wajib (Do)

1. **Dependensi Granular Per Consistency Group:** Hubungkan setiap job/asset `push_serving_<group>` hanya ke model mart DWH dan Quality Gate milik grup tersebut agar grup cepat (intraday) tidak perlu menunggu model harian yang lambat.
2. **Anti-Overlap Per Grup:** Terapkan `max_active_runs = 1` (atau concurrency key per `sync_group`) pada masing-masing pipeline push sehingga keterlambatan satu run tidak memicu race condition swap pada grup yang sama, sambil tetap mengizinkan grup lain berjalan paralel.
3. **Resource Pool Bersama untuk Serving DB:** Pasang pool koneksi/slot khusus Serving DB (mis. `serving_db_write_pool`) pada orkestrator agar ketika beberapa jadwal cadence jatuh di menit yang sama (mis. pukul 00:00), beban bulk write tidak membanjiri I/O Serving DB secara bersamaan.
4. **SLA & Alerting Per Grup:** Definisikan ambang SLA freshness terpisah per `sync_group` (mis. grup 15m alert jika telat > 30m; grup harian alert jika belum sukses lewat pukul 07:00).

### Larangan Keras (Don't)

- **Dilarang menjadwalkan push Serving dengan cron terpisah yang tidak terikat pada status Quality Gate mart upstream** untuk grup terkait.
- **Dilarang membiarkan seluruh grup cadence menembak Serving DB bersamaan tanpa concurrency pool** pada jam pergantian hari.

<!-- checklist -->
- [ ] Setiap `sync_group` Serving memiliki job/asset orkestrasi terpisah yang hanya bergantung pada mart DWH dan Quality Gate grupnya.
- [ ] Concurrency guard (`max_active_runs = 1` per grup + shared write pool Serving DB) dikonfigurasi untuk mencegah race condition dan lonjakan I/O.
- [ ] Ambang SLA freshness dan alerting dibedakan per `sync_group`.
