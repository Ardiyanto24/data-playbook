---
id: orchestration/trigger/sensor-event-driven
domain: orchestration
group: trigger
title: Sensor & Event-Driven Trigger
description: Pemicuan pipeline berbasis kedatangan file, webhook, atau event eksternal dengan pola deferrable/reschedule non-blocking dan deduplikasi idempoten.
order: 41
---

## Strategi Trigger: Sensor & Event-Driven

Pipeline dipicu oleh kemunculan objek baru di Object Storage (S3/GCS/MinIO), webhook, pesan antrean, atau selesainya job upstream eksternal.

### Aturan Wajib Sensor (Anti-Poke Blocking)
- **Wajib Non-Blocking (`deferrable` / `reschedule`):** pada Airflow, sensor **wajib** memakai `deferrable=True` (Triggerer) atau `mode="reschedule"` — **dilarang keras** menggunakan `mode="poke"` untuk menunggu lebih dari 60 detik karena menyandera slot worker dan memicu deadlock. Pada Dagster/Prefect/Kestra, gunakan daemon sensor/event trigger berbasis cursor ringan.
- **Timeout & Soft-Fail Terdefinisi:** setiap sensor wajib memiliki `timeout` eksplisit (mis. 1–4 jam sesuai ekspektasi kedatangan data) dan perilaku jelas saat timeout: `fail + alert` untuk feed kritis, atau `soft_fail` / skip terkontrol untuk feed opsional.
- **Cursor & Deduplikasi Event (Idempotency):**
  - Simpan cursor/offset evaluasi terakhir secara persisten agar sensor tidak memproses ulang seluruh file lama setiap siklus tick.
  - Gunakan `run_key` / `idempotency_key` (mis. hash nama file + `etag` / `event_id`) sehingga event duplikat (*at-least-once delivery*) tidak memicu dua run untuk data yang sama.
- **Evaluasi Tick Cepat & Ringan:** 1 iterasi sensor dilarang membaca isi file atau menjalankan query berat; cukup cek metadata (`HEAD` / prefix listing dengan pagination terbatas / tabel status).
- **Marker File untuk Upload Multi-Part:** bila sistem eksternal mengunggah banyak file per batch, sensor wajib menunggu file penanda selesai (`_SUCCESS` / manifest JSON) agar pipeline tidak menarik batch yang masih setengah terunggah.

<!-- checklist -->
- [ ] Seluruh sensor menggunakan mode non-blocking (`deferrable` / `reschedule` / daemon cursor) dan tidak pernah melakukan `poke` blocking jangka panjang.
- [ ] Setiap sensor memiliki `timeout` eksplisit, cursor persisten, dan `run_key` / deduplikasi untuk mencegah double-trigger.
- [ ] Evaluasi sensor hanya memeriksa metadata ringan (atau marker file `_SUCCESS`) tanpa membaca payload data penuh.
