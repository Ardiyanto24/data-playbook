---
id: ingestion/testing/strict
domain: ingestion
group: testing
title: "Testing Ingestion Ketat (Production Critical)"
description: "Cakupan penuh testing standar ditambah uji idempotency & backfill otomatis (re-run 2x nol duplikat), uji quarantine bad-records, dan contract schema test."
order: 92
conflicts:
  - ingestion/testing/light
  - ingestion/testing/standard
---

<!-- target: ingestion -->
## Strategi Testing Ingestion Ketat (Production Critical)
Wajib diterapkan pada pipeline finansial, multi-cadence kompleks, atau volume tinggi yang tidak menoleransi duplikasi maupun kehilangan data:
- **Semua Cakupan Standar:** unit test parser, mock HTTP resilience/token lock, dan integration test loader pada container lokal.
- **Uji Idempotency & Backfill Otomatis:** setiap extractor wajib memiliki test yang menjalankan window tanggal yang sama **2 kali berturut-turut** (termasuk simulasi kegagalan di tengah batch lalu retry) dan memverifikasi hasil akhir memiliki **0 baris duplikat** serta jumlah baris identik.
- **Uji Bad Records & Quarantine/DLQ:** masukkan record cacat terencana (tanggal invalid, JSON rusak, kolom wajib null) dan verifikasi perilaku sesuai kebijakan proyek (`fail-all` rollback penuh atau `quarantine-dlq` memisahkan tepat baris cacat beserta alasan error).
- **Schema Contract & Drift Test:** uji skenario kolom baru, kolom hilang, dan perubahan tipe data terhadap kontrak landing.

<!-- checklist -->
- [ ] Test idempotency menjalankan window yang sama 2x berturut-turut dengan hasil 0 duplikat
- [ ] Test skenario bad-records memverifikasi rollback penuh atau pemisahan tepat ke quarantine/DLQ
- [ ] Test schema drift memverifikasi respons pipeline saat kolom sumber bertambah atau berubah tipe

<!-- target: git -->
## Gerbang CI Testing Ingestion (Ketat)
- Wajib menjalankan unit test, mock resilience, integration test idempotency/backfill 2x, dan contract test sebagai status check wajib pada Pull Request `ingestion/`.
- Dilarang menonaktifkan atau melewati (`skip`) test idempotency untuk meloloskan merge.

<!-- checklist -->
- [ ] Status check CI memblokir merge bila test idempotency, quarantine, atau contract Ingestion gagal
- [ ] Tidak ada test Ingestion kritis yang di-skip tanpa alasan terdokumentasi di PR
