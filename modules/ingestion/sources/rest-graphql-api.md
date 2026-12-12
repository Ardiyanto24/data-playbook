---
id: ingestion/sources/rest-graphql-api
domain: ingestion
group: sources
title: REST / GraphQL API
description: Standar penarikan API eksternal termasuk cursor pagination, autentikasi aman, rate-limit, serta pola parent-child / detail fan-out yang tahan kegagalan
order: 41
---

## Sumber Data: REST / GraphQL API (Termasuk Parent-Child Fan-Out)

API eksternal (API marketplace, payment gateway, sistem ERP/CRM) sering memiliki rate-limit ketat, pagination tidak stabil, dan struktur endpoint bertingkat. Terapkan standar berikut:

1. **Pagination Aman & Batas Permintaan:**
   - Prioritaskan **cursor / next-page token pagination** daripada offset/page-number saat tersedia, dan wajib pasang batas pengaman (*loop guard* / cek perubahan cursor) agar bug API yang mengembalikan cursor sama tidak menyebabkan *infinite loop*.
   - Untuk **GraphQL**, wajib tulis query dengan field eksplisit (jangan introspeksi dinamis saat runtime), tetapkan batas `first`/`limit` halaman yang konservatif agar tidak memicu *query complexity/cost limit*, dan periksa array `errors` meskipun HTTP status `200 OK`.
   - Selalu perlakukan respons `200 OK` dengan body error aplikasi (mis. `{"code": "RATE_LIMIT", "data": null}`) sebagai error eksplisit — **dilarang** hanya memeriksa HTTP status code.

2. **Pola Parent-Child / Detail Fan-Out:**
   - Banyak API mengharuskan pemanggilan endpoint daftar ringkas terlebih dahulu (mis. `GET /orders?updated_from=...`) lalu melakukan *fan-out* untuk menarik detail per ID (mis. `GET /orders/{id}` atau batch `POST /orders/details`).
   - **Utamakan batch detail endpoint** (mis. 50–100 ID per request) daripada 1 request per ID apabila API menyediakannya.
   - Simpan hasil **parent list** terlebih dahulu (atau proses secara streaming dalam micro-batch terukur dengan *bounded concurrency* / `asyncio.Semaphore` + rate limiter) agar jika kegagalan terjadi di tengah fan-out, pipeline bisa melanjutkan dari ID yang belum selesai tanpa mengulang penarikan parent dari awal.
   - Catat relasi parent-child (`parent_id`, `_batch_id`) dan pastikan ketidakcocokan jumlah detail vs parent (mis. ID hilang `404` atau gagal setelah retry habis) ditangani secara eksplisit sesuai kebijakan bad-records (fail-all atau quarantine ID gagal untuk di-retry), bukan diabaikan diam-diam.

3. **Autentikasi, Signature & Idempotency Jendela Waktu:**
   - Pisahkan logika autentikasi (OAuth2, HMAC request signing, API key rotation) ke modul auth tersendiri; pastikan clock skew handling dan refresh token proaktif sebelum masa berlaku habis.
   - Terapkan **safety overlap window** (mis. mundur 5–15 menit dari watermark terakhir) saat menarik endpoint berbasis `updated_at` untuk mengantisipasi *eventual consistency* atau keterlambatan indexing di sisi penyedia API, dengan deduplikasi idempoten di tahap load/DWH.

<!-- checklist -->
- [ ] Pagination API memakai cursor/token dengan pengaman anti-infinite-loop, serta mengecek body error aplikasi (termasuk GraphQL `errors` pada HTTP `200 OK`)
- [ ] Pola parent-child / detail fan-out mengutamakan batch detail endpoint, membatasi konkurensi sesuai rate-limit, dan melacak/menangani ID detail yang gagal secara eksplisit
- [ ] Autentikasi/HMAC/OAuth terisolasi rapi tanpa membocorkan token ke log, dan query incremental API memakai safety overlap window yang aman terhadap eventual consistency
