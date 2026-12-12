---
id: consumption/targets/web-mobile-app
domain: consumption
group: targets
title: Web & Mobile Application Consumer
description: Standar konsumsi data Serving oleh aplikasi Web/Mobile mencakup budget latensi, pagination, degradasi elegan saat data stale/maintenance, konsistensi format uang/waktu, dan perlindungan trafik tinggi.
order: 32
---

## Target Konsumen: Web & Mobile Application

Aplikasi Web atau Mobile mengonsumsi data analitik/ringkasan dari Serving Layer (melalui Data API OpenAPI atau Direct Read-Only View internal pada backend). Profil bebannya adalah latensi rendah (*sub-second*), konkurensi tinggi, dan toleransi nol terhadap downtime halaman.

### Aturan Wajib (Do)

1. **Budget Latensi & Query Berpola Tetap:** Setiap query/endpoint yang dipanggil dari layar Web/Mobile wajib menargetkan p95 `< 300ms`–`500ms`, hanya menggunakan pola filter yang 100% tercakup index Serving, dan wajib memiliki batas rentang tanggal default serta pagination (`max_limit`).
2. **Cache-Aware terhadap `_synced_at`:** Untuk ringkasan dashboard pengguna yang dibaca berulang kali antar-refresh, manfaatkan HTTP caching (`ETag`, `Cache-Control: private, max-age=...`) atau Redis cache di backend yang di-key dengan `(tenant_id, user_scope, query_params, synced_at_bucket)` agar lonjakan trafik UI tidak membanjiri Serving DB.
3. **Degradasi Elegan (*Graceful Degradation*):**
   - Tampilkan label kesegaran data (`Data diperbarui ...`) berdasarkan `synced_at_utc` yang dikonversi ke zona waktu pengguna.
   - Jika `synced_at_utc` melewati batas SLA (`stale`), tampilkan banner informasi non-blocking (jangan crash halaman).
   - Jika Serving sedang timeout/unavailable, kembalikan status error terkendali (`503 Service Unavailable` dengan `Retry-After`) atau fallback cache aman tanpa menjatuhkan fitur transaksional inti aplikasi.
4. **Serialisasi Presisi Uang & Waktu:** Backend mengirimkan angka finansial sebagai string desimal eksak (`"125000.50"`) atau integer minor-unit + kode mata uang ISO (`currency: "IDR"`), dan timestamp selalu dalam format **ISO-8601 UTC** (`...Z`) agar frontend Web/Mobile memformat tampilan lokal secara konsisten tanpa kehilangan presisi floating-point JavaScript.
5. **Isolasi Beban Analitik dari OLTP Aplikasi:** Koneksi pool ke Serving DB wajib terpisah sepenuhnya dari pool database OLTP utama aplikasi beserta circuit breaker/timeout singkat (mis. `3s`–`5s` di HTTP client/backend) sehingga lambatnya satu widget analitik tidak pernah membuat thread/worker aplikasi utama kehabisan slot.

### Larangan Keras (Don't)

- **Dilarang melakukan koneksi langsung dari browser (frontend JS) atau aplikasi mobile ke Serving DB**; semua traffic client-side wajib melewati backend/Data API terautentikasi.
- **Dilarang mengeksekusi query analitik bebas tanpa index atau memuat seluruh histori tanpa pagination** pada halaman landing/home aplikasi.
- **Dilarang mengirim angka uang dalam tipe float JSON mentah** lalu melakukan kalkulasi penjumlahan ulang di client-side JavaScript.

<!-- checklist -->
- [ ] Semua query/endpoint Web & Mobile dibatasi pagination, rentang tanggal default, index Serving yang sesuai, dan timeout singkat terpisah dari OLTP inti.
- [ ] Frontend menampilkan informasi kesegaran data (`synced_at_utc`) serta menangani kondisi data stale/timeout secara elegan tanpa mematahkan fitur utama aplikasi.
- [ ] Nilai finansial dikirim sebagai string desimal atau integer minor-unit (+ kode mata uang) dan timestamp selalu ISO-8601 UTC.
