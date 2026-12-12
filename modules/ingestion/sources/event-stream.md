---
id: ingestion/sources/event-stream
domain: ingestion
group: sources
title: Event & Message Stream (Kafka, Redpanda, RabbitMQ, Pub/Sub)
description: Konsumsi event stream ke raw/landing secara at-least-once yang idempoten dengan commit offset manual setelah tulis sukses, micro-batching, dan DLQ
order: 43
provides:
  - source:event-stream
---

## Sumber Data: Event / Message Stream (Kafka / Redpanda / RabbitMQ / Pub/Sub)

Konsumsi dari message broker ke raw/landing menuntut disiplin offset, micro-batching, dan ketahanan terhadap pesan duplikat maupun rusak (*poison pill*):

1. **Manual Commit After Write (Anti Data Loss):**
   - **Dilarang keras** mengaktifkan `enable.auto.commit=True` pada consumer Kafka/Redpanda atau `auto_ack=True` pada RabbitMQ sebelum data benar-benar berhasil ditulis dan ter-flush ke zona raw/landing.
   - Alur wajib: poll/tarik batch pesan -> validasi & tambahkan metadata stream -> tulis tuntas (flush/commit) ke landing/raw -> baru lakukan **manual offset commit / ACK**.
   - Gunakan `consumer_group_id` yang eksplisit, stabil, dan terpisah antar-environment (`dev`, `staging`, `prod`) agar consumer pengembangan tidak mencuri pesan atau menggeser offset produksi.

2. **Micro-Batching & Preservasi Metadata Event:**
   - Kumpulkan pesan menjadi **micro-batch** berdasarkan dua batas pemicu: jumlah maksimum pesan **atau** batas waktu flush (mis. 5.000 pesan atau setiap 60 detik, mana yang lebih dulu tercapai) agar tidak menghasilkan ribuan file kecil (*small files*) maupun lonjakan transaksi kecil ke DWH.
   - Simpan metadata broker secara lengkap di raw: `_event_id` (atau kunci dedup pesan), `_topic`, `_partition`, `_offset` (atau `_message_id`), `_event_ts` (timestamp event dalam UTC), dan `_ingested_at` (waktu masuk landing dalam UTC).
   - Karena sistem event stream bersifat *at-least-once* dan dapat mengalami *rebalance* atau *out-of-order delivery*, seluruh sink/raw harus toleran terhadap duplikat dan mempartisi data berdasarkan waktu yang jelas (biasanya tanggal event atau tanggal ingest sesuai kebutuhan late-arriving data).

3. **Penanganan Poison Pill & Backpressure:**
   - Pesan dengan payload korup / tidak valid JSON / melanggar skema tidak boleh membuat consumer terjebak dalam *infinite crash-loop* pada offset yang sama. Tangani sesuai kebijakan bad-records proyek: alihkan ke **Dead-Letter Topic / Quarantine** beserta pesan error + offset aslinya lalu lanjutkan commit offset (atau hentikan dengan alert kritikal bila kebijakan `fail-all`).
   - Pastikan pemrosesan batch selesai di bawah `max.poll.interval.ms` / batas lease ACK broker agar tidak memicu *consumer group rebalance* berulang.

<!-- checklist -->
- [ ] Consumer memakai manual offset commit / manual ACK yang hanya dijalankan setelah micro-batch sukses ditulis ke raw/landing (auto-commit nonaktif)
- [ ] `consumer_group_id` terisolasi per environment dan setiap record menyimpan metadata broker (`_event_id`, `_topic`, `_partition`, `_offset`, `_event_ts` UTC, `_ingested_at` UTC)
- [ ] Micro-batching memakai batas jumlah & batas waktu flush untuk mencegah small files, serta tersedia penanganan eksplisit untuk pesan *poison pill* tanpa crash-loop
