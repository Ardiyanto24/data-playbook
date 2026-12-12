---
id: ingestion/pattern/streaming-webhook
domain: ingestion
group: pattern
title: Streaming / Webhook + Batch Reconciliation
description: Penerimaan event real-time & webhook eksternal dengan verifikasi signature, fast-ack, idempotency key, dan batch reconciliation periodik untuk menjamin kelengkapan data
order: 54
---

## Pola Penarikan: Streaming / Webhook + Batch Reconciliation

Webhook dan event streaming memberikan latensi rendah, tetapi rentan kehilangan event saat gangguan jaringan, pengiriman ulang (*duplicate delivery*), dan urutan tidak terjamin (*out-of-order*). Terapkan pola defensif dua lapis berikut:

1. **Keamanan & Ketahanan Endpoint Penerima Webhook:**
   - Setiap endpoint webhook wajib memverifikasi **signature kriptografi** (HMAC-SHA256 / public key signature) dan timestamp replay window sebelum menerima payload; tolak permintaan tak terverifikasi dengan `401`/`403`.
   - **Fast-ACK (Anti-Timeout Sender):** penerima webhook **dilarang** menjalankan query DWH berat atau transformasi sinkron sebelum membalas HTTP `2xx`. Validasi signature -> tulis payload mentah secara durable ke antrean/message broker atau raw staging cepat -> segera kembalikan `200`/`202 Accepted` (< 2 detik).
   - Terapkan batas ukuran body request (*max payload size*) dan rate-limit pada ingress webhook.

2. **Idempotency & Raw Event Envelope:**
   - Ekstrak atau bentuk **idempotency key** deterministik per event (`_event_id` dari header/body penyedia, atau hash SHA-256 dari kombinasi field kunci + tipe event + timestamp event).
   - Simpan payload webhook mentah secara utuh (`raw_payload` JSON) beserta metadata (`_event_id`, `_event_type`, `_event_ts` UTC, `_ingested_at` UTC, `_source`) agar kegagalan parsing atau perubahan skema penyedia tidak menyebabkan kehilangan data permanen.

3. **Batch Reconciliation Wajib (Safety Net Kelengkapan):**
   - **Dilarang** mengandalkan webhook sebagai satu-satunya sumber kebenaran (*single point of capture*) untuk data transaksi/keuangan kritis.
   - Wajib pasangkan setiap jalur webhook dengan **job Batch Reconciliation terjadwal** (mis. harian atau per beberapa jam lewat API polling/export penyedia) yang membandingkan daftar ID/event dalam jendela waktu tertentu dan menarik ulang event yang terlewat (*missed webhooks*) secara idempoten.
   - Catat metrik `missed_events_recovered` pada job rekonsiliasi dan picu alert jika persentase webhook yang hilang melampaui ambang batas normal.

<!-- checklist -->
- [ ] Penerima webhook memverifikasi signature kriptografi + replay window dan menerapkan pola fast-ACK (persist durable ke antrean/staging sebelum membalas `2xx` tanpa proses berat sinkron)
- [ ] Setiap event menyimpan `_event_id` idempoten dan payload mentah utuh beserta `_event_ts` (UTC) dan `_ingested_at` (UTC)
- [ ] Tersedia job Batch Reconciliation terjadwal untuk mendeteksi dan menarik ulang event webhook yang terlewat beserta metrik & alert `missed_events_recovered`
