---
id: ingestion/testing/standard
domain: ingestion
group: testing
title: "Testing Ingestion Standar (Produksi)"
description: "Unit test pagination/retry 429/token lock dengan mock HTTP ditambah integration test loader terhadap Docker DB atau Object Storage lokal."
order: 91
conflicts:
  - ingestion/testing/light
  - ingestion/testing/strict
---

<!-- target: ingestion -->
## Strategi Testing Ingestion Standar (Produksi)
Memastikan extractor tahan banting terhadap kegagalan jaringan/API dan menulis data akurat ke landing zone:
- **Mock HTTP Resilience Tests:** gunakan mock server/transport (`respx`, `responses`, `httptest`) untuk menguji pagination multi-halaman, retry exponential backoff pada `429 Retry-After` dan `5xx`, fail-fast pada `4xx`, serta mekanisme lock saat refresh token OAuth.
- **Integration Test Loader Lokal:** jalankan pengujian tulis terhadap container lokal (Postgres/DuckDB/MinIO via Docker Compose atau `testcontainers`) untuk memverifikasi pembuatan tabel/partisi raw, kolom metadata `_ingested_at`/`_source`/`_batch_id`, dan kebijakan schema drift.
- **Isolasi Fixture:** seluruh fixture test sintetis berukuran kecil dan deterministik (tidak bergantung jam dinding saat ini).

<!-- checklist -->
- [ ] Mock HTTP test mencakup pagination, retry 429/5xx, fail-fast 4xx, dan refresh token aman
- [ ] Integration test loader berhasil menulis ke container DB atau Object Storage lokal dengan metadata lengkap

<!-- target: git -->
## Gerbang CI Testing Ingestion (Standar)
- Jalankan suite unit test dan mock HTTP Ingestion pada setiap Pull Request yang menyentuh `ingestion/`.
- Integration test loader dijalankan pada job CI ber-service container (atau DuckDB/MinIO lokal) sebelum merge ke branch integrasi/produksi.

<!-- checklist -->
- [ ] CI PR menjalankan unit test dan mock HTTP test Ingestion secara otomatis
- [ ] Integration test loader lulus sebelum merge perubahan pada `ingestion/`
