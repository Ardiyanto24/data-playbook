---
id: orchestration/trigger/scheduled-cron
domain: orchestration
group: trigger
title: Scheduled Cron Trigger
description: Pemicuan pipeline berbasis interval atau ekspresi cron terstandar dalam UTC dengan staggering jadwal dan anti-overlap.
order: 40
---

## Strategi Trigger: Scheduled Cron

Pipeline dipicu secara deterministik berdasarkan jadwal waktu (ekspresi cron atau interval tetap).

### Aturan Penjadwalan Cron
- **Seluruh Jadwal dalam UTC:** definisikan cron expression menggunakan zona waktu **UTC** secara eksplisit (mis. `timezone="UTC"`). Bila bisnis membutuhkan rilis pukul `07:00 WIB` (`UTC+7`), jadwalkan di `00:00 UTC` dan dokumentasikan padanan waktu lokalnya di komentar/SPEC agar tidak terpengaruh perbedaan timezone server atau DST.
- **Staggering Jadwal (Anti Thundering Herd):** hindari menumpuk seluruh pipeline tepat di menit `:00` (`0 * * * *` atau `0 0 * * *`). Sebar menit mulai antar-sumber (mis. `:02`, `:07`, `:12`, `:17`) untuk meratakan beban CPU, RAM, koneksi DB, dan kuota API.
- **Anti-Blind Downstream Cron:** dilarang menjadwalkan cron terpisah untuk transformasi DWH atau `push_serving` dengan sekadar "menebak" Ingestion sudah selesai 15 menit sebelumnya. Gunakan dependency eksplisit, sensor, atau trigger berbasis asset/upstream status.
- **Batas Concurrency & Catchup:** setiap jadwal wajib menetapkan `catchup=False` dan `max_active_runs=1` (kecuali backfill terkendali) agar jadwal yang tertunda tidak memicu tumpukan eksekusi serentak.

<!-- checklist -->
- [ ] Seluruh ekspresi cron menggunakan zona waktu UTC eksplisit dengan staggering menit agar tidak menumpuk di `:00`.
- [ ] Transformasi DWH dan push Serving tidak memakai cron terpisah yang "buta" terhadap status keberhasilan upstream.
- [ ] Setiap pipeline terjadwal memiliki `catchup=False` dan `max_active_runs` untuk mencegah eksekusi tumpang tindih.
