---
id: serving/sync/reverse-etl-push
domain: serving
group: sync
title: Reverse ETL / Operational API Push
description: Mendorong hasil mart DWH ke endpoint REST API, Webhook, atau sistem operasional eksternal dengan idempotency key, rate-limit control, diff detection, dan DLQ baris gagal.
order: 73
---

## Strategi Sync: Reverse ETL / Operational Push

Data matang dari mart DWH (mis. segmen pelanggan, skor risiko, status pemenuhan, atau ringkasan komisi) didorong keluar ke API operasional internal maupun SaaS/Webhook pihak ketiga melalui protokol HTTP/API.

### Aturan Wajib (Do)

1. **Diff Snapshot Wajib (Hanya Push Perubahan):** Bandingkan snapshot mart saat ini dengan tabel state push terakhir (`serving.reverse_etl_state` berbasis `(target_system, entity_id, payload_hash)`) sehingga hanya record `CREATED`, `UPDATED`, atau `DEACTIVATED` yang dikirim ke API tujuan.
2. **Idempotency Key di Setiap Request:** Sertakan header atau field `Idempotency-Key` deterministik (mis. hash dari `target_system + entity_id + payload_hash`) pada setiap request `POST`/`PUT`/`PATCH` agar retry akibat network timeout tidak pernah memicu aksi ganda (mis. kirim email/notifikasi dobel atau saldo ganda).
3. **Rate-Limit, Concurrency Cap & Backoff:**
   - Batasi concurrency dan RPS secara eksplisit sesuai kuota API tujuan (token bucket / semaphore).
   - Patuhi header `429 Retry-After` dan terapkan exponential backoff + jitter hanya untuk error transient (`429`, `5xx`, timeout).
   - Jangan retry error permanen `4xx` (`400`, `401`, `403`, `422`); langsung arahkan ke DLQ/quarantine.
4. **Dead-Letter Queue (DLQ) & Circuit Breaker:**
   - Catat setiap record yang ditolak API tujuan ke tabel `serving.reverse_etl_dlq` (`target_system`, `entity_id`, `payload_hash`, `http_status`, `error_message`, `failed_at_utc`) untuk retry terkontrol pasca-perbaikan.
   - Hentikan batch (*circuit breaker*) bila error rate melebihi ambang (mis. `> 5%` atau `10` kegagalan berturut-turut) atau bila jumlah perubahan/penghapusan melonjak tak wajar dibanding baseline.
5. **Batch Endpoint & Timeout Ketat:** Prioritaskan endpoint batch/bulk milik API tujuan (mis. 50–100 record per HTTP call) daripada 1 HTTP request per baris, dan wajib pasang connect/read timeout eksplisit di setiap HTTP client.

### Larangan Keras (Don't)

- **Dilarang mendorong seluruh isi tabel mart ke API/Webhook eksternal setiap jadwal** tanpa diff detection (menghabiskan kuota API dan memicu spam/rate-limit ban).
- **Dilarang melakukan retry tanpa batas atau tanpa `Idempotency-Key`** pada endpoint non-idempoten.
- **Dilarang mencatat token API, Authorization header, atau PII mentah** ke tabel DLQ maupun log aplikasi.

<!-- checklist -->
- [ ] Push operasional hanya mengirim delta perubahan berbasis `payload_hash` di tabel state dan menyertakan `Idempotency-Key` deterministik di setiap request.
- [ ] HTTP client memiliki timeout eksplisit, concurrency/rate-limit cap, kepatuhan `429 Retry-After`, serta circuit breaker saat error rate melonjak.
- [ ] Record yang ditolak (`4xx`) dialihkan ke tabel DLQ tanpa membocorkan token/PII ke log dan memicu alert operasional.
