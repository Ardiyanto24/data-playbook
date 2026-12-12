---
id: consumption/access/data-api-openapi
domain: consumption
group: access
title: Backend Data API (OpenAPI Contract-First)
description: Layanan Backend Data API (Go/FastAPI/Node) berbasis kontrak OpenAPI agar Serving DB tidak pernah terekspos langsung ke klien, lengkap dengan auth, validasi, pagination, rate-limit, CI contract check, dan reverse proxy.
order: 11
---

<!-- target: consumption -->

## Jalur Akses: Backend Data API (OpenAPI Contract-First)

Semua aplikasi eksternal, web/mobile client, atau integrasi multi-client mengakses data Serving secara eksklusif melalui layanan **Backend Data API** (mis. Go, FastAPI, atau Node/TypeScript) yang dirancang **Contract-First** menggunakan spesifikasi OpenAPI 3.1. Serving DB tidak pernah terekspos langsung ke klien.

### Aturan Wajib (Do)

1. **Contract-First OpenAPI (`contracts/openapi.yaml`):**
   - Setiap endpoint, parameter filter, struktur pagination, kode error (`400`, `401`, `403`, `422`, `429`, `500`), dan skema respons **wajib didefinisikan lebih dulu** di spesifikasi OpenAPI (`contracts/openapi.yaml`) sebelum implementasi handler.
   - Versikan seluruh endpoint di path URL (`/api/v1/...`); perubahan breaking wajib membuka `/api/v2/...` sambil mempertahankan `/api/v1/...` selama masa transisi.
2. **Keamanan & Autentikasi Ketat:**
   - Wajib verifikasi JWT / OAuth2 / API Key ter-hash di middleware sebelum handler menyentuh database.
   - Terapkan validasi ketat input (whitelist kolom `sort_by`, batas rentang `date_from`–`date_to` maksimal, validasi enum/UUID) dan **100% parameterized query** (nol string interpolation untuk SQL).
   - Jangan pernah meneruskan pesan error raw SQL/stack trace database ke respons HTTP klien (kembalikan error envelope standar + `request_id`).
3. **Pagination, Rate-Limit & Caching Wajib:**
   - Setiap endpoint daftar/list wajib mengembalikan struktur pagination deterministik (utamakan cursor-based pagination untuk dataset besar; atau `limit`/`offset` dengan `default_limit = 50`, `max_limit = 200`).
   - Terapkan rate-limit per klien/token/IP dan cache respons (ETag / `Cache-Control` / Redis response cache yang di-invalidate berdasarkan `_synced_at`) untuk endpoint KPI ber-traffic tinggi.
4. **Transparansi Freshness di Respons API:** Setiap respons analitik wajib menyertakan metadata `meta.synced_at_utc` (dan opsional `meta.stale: true/false` jika melewati SLA) beserta header `X-Data-Synced-At`.
5. **Endpoint Health & Readiness:** Sediakan `/healthz` (liveness proses) dan `/readyz` (cek koneksi Serving DB + freshness metadata) secara terpisah untuk orchestrator/reverse proxy.

### Larangan Keras (Don't)

- **Dilarang mengekspos endpoint query SQL bebas** (*arbitrary SQL execution*) dari klien web/mobile.
- **Dilarang mengembalikan seluruh isi tabel tanpa `LIMIT`/pagination** pada endpoint list.
- **Dilarang mengekspos kolom internal pipeline** (`_batch_id`, `_row_hash`, internal surrogate key yang tidak dibutuhkan) kecuali diminta eksplisit di kontrak OpenAPI.
- **Dilarang mengizinkan klien aplikasi terhubung langsung ke PostgreSQL/ClickHouse Serving** melewati Data API.

### Contoh Envelope Respons Standar Data API

```json
{
  "data": [
    {
      "order_date": "2026-04-01",
      "net_revenue": "125450000.00",
      "currency": "IDR",
      "order_count": 412
    }
  ],
  "pagination": {
    "limit": 50,
    "next_cursor": "eyJkYXRlIjoiMjAyNi0wNC0wMSJ9"
  },
  "meta": {
    "synced_at_utc": "2026-04-02T01:05:12Z",
    "timezone": "Asia/Jakarta"
  }
}
```

<!-- checklist -->
- [ ] Seluruh endpoint Data API didefinisikan lebih dulu di `contracts/openapi.yaml` dengan prefix versi (`/api/v1/...`), auth wajib, dan validasi input whitelist.
- [ ] Setiap endpoint list menerapkan pagination wajib (`max_limit`), rate-limiting, parameterized query, dan error envelope tanpa bocor raw SQL/stack trace.
- [ ] Setiap respons analitik menyertakan `meta.synced_at_utc` (dan/atau header `X-Data-Synced-At`) serta format uang string desimal/integer minor-unit yang konsisten.

<!-- target: git -->

## CI Contract Gate untuk Data API (OpenAPI)

Karena Data API adalah kontrak publik ke aplikasi dan konsumen, repositori Git wajib memvalidasi spesifikasi OpenAPI di setiap Pull Request.

### Aturan Wajib (Do)

1. **Lint & Schema Validation OpenAPI di CI:** Jalankan validator OpenAPI (mis. `spectral` / `redocly lint` / `openapi-spec-validator`) di workflow CI path-based untuk `contracts/openapi*.yaml`.
2. **Breaking Change Detection Otomatis:** Pasang diff check OpenAPI terhadap branch target (`oasdiff breaking` atau sejenisnya) di CI. Setiap penghapusan endpoint, penghapusan field respons, perubahan tipe data, atau penambahan required parameter pada `/api/v1/...` **wajib gagal CI** kecuali dirilis di versi baru (`/api/v2/...`).
3. **Sinkronisasi Kode ↔ Kontrak:** Jalankan contract test (atau validasi skema respons OpenAPI di test integrasi API) agar implementasi handler tidak pernah menyimpang dari dokumen `openapi.yaml`.

### Larangan Keras (Don't)

- **Dilarang menggabungkan PR yang mengubah respons endpoint Data API tanpa memperbarui `contracts/openapi.yaml`** di commit/PR yang sama.
- **Dilarang menonaktifkan breaking-change check OpenAPI** untuk meloloskan perubahan kolom sepihak di versi API aktif.

<!-- checklist -->
- [ ] CI menjalankan lint spesifikasi OpenAPI dan pemeriksaan breaking change (`oasdiff` atau setara) terhadap branch utama pada setiap PR.
- [ ] Test integrasi memverifikasi kesesuaian respons aktual Data API terhadap skema `contracts/openapi.yaml`.

<!-- target: ops -->

## Isolasi Jaringan & Reverse Proxy Data API

Layanan Data API bertindak sebagai satu-satunya gerbang HTTPS terautentikasi di depan Serving DB sehingga port database tidak pernah tersentuh dari jaringan luar.

### Aturan Wajib (Do)

1. **Serving DB 100% Privat di Belakang Data API:** Tempatkan Serving DB pada jaringan internal (`internal: true` di Docker Compose atau Private Subnet di Cloud/K8s) tanpa publik IP dan tanpa port forwarding ke host publik. Hanya container Data API (dan BI internal privat jika aktif) yang terhubung ke jaringan Serving DB tersebut.
2. **Reverse Proxy + TLS + Rate-Limit Edge:** Ekspos Data API hanya melalui reverse proxy (Caddy / Nginx / Cloud Load Balancer / Ingress) dengan HTTPS TLS 1.2+, HSTS, CORS whitelist ketat (dilarang `Access-Control-Allow-Origin: *` untuk endpoint ber-auth), batas ukuran body request, dan edge rate-limiting.
3. **Timeout & Resource Limit Berlapis:** Samakan hirarki timeout agar tidak ada request menggantung: `proxy_read_timeout` (mis. `25s`) > API request timeout (`20s`) > DB `statement_timeout` (`15s`). Tetapkan `mem_limit`, `cpus`, dan graceful shutdown (`SIGTERM`) pada container Data API.
4. **Structured Access Logging & Metrics:** Catat metrik latency p50/p95/p99, status code 4xx/5xx, `request_id`, `client_id` (tanpa token/PII), dan ukuran pool koneksi DB untuk deteksi dini bottleneck.

### Larangan Keras (Don't)

- **Dilarang mem-publish port Serving DB (`5432`/`8123`/`6379`) ke publik** saat Data API sudah aktif.
- **Dilarang menjalankan container Data API sebagai `root`** atau dengan `CORS: *` pada endpoint terautentikasi.

<!-- checklist -->
- [ ] Serving DB berada pada jaringan privat tertutup tanpa port publik, dan hanya Data API (serta BI internal bila dikonfigurasi) yang dapat menjangkaunya.
- [ ] Data API berada di belakang reverse proxy HTTPS dengan CORS whitelist ketat, edge rate-limit, dan hirarki timeout (`proxy > api > db statement_timeout`).
- [ ] Container Data API berjalan non-root dengan resource limit, graceful shutdown, dan logging/metrik p95/error rate tanpa mencetak secret.
