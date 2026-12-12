---
id: consumption/addons/embedded-analytics
domain: consumption
group: addons
title: Embedded Analytics (Dashboard & Chart Tertanam)
description: Standar keamanan, signed token/JWT berumur pendek, locked tenant filter server-side, isolasi performa, dan proteksi iframe/SDK untuk dashboard analitik yang tertanam di aplikasi web.
order: 41
---

## Add-On Consumption: Embedded Analytics

Dashboard atau chart analitik ditanamkan langsung ke dalam antarmuka aplikasi web (baik melalui **Signed Embed BI** seperti Metabase/Superset Guest Token/Looker Signed Embed, maupun **Custom Chart SDK** di atas Data API) untuk pengguna eksternal atau pelanggan multi-tenant.

### Aturan Wajib (Do)

1. **Signed Token Berumur Pendek dari Backend (Server-Side Only):**
   - Token embed (JWT / Guest Token) **wajib ditandatangani di backend aplikasi** setelah memverifikasi sesi & otorisasi pengguna, dengan masa berlaku singkat (`exp <= 10–15 menit`) dan refresh terukur.
   - Kunci rahasia penandatanganan (*embedding secret key*) dilarang keras terekspos ke bundle frontend/browser.
2. **Locked Server-Side Filter (Anti-Tampering):**
   - Parameter isolasi seperti `tenant_id`, `organization_id`, atau `user_scope` **wajib dikunci (`locked`) di dalam payload JWT yang ditandatangani** (atau dipaksa di layer RLS/Data API) sehingga pengguna tidak pernah bisa memodifikasi URL/iframe query param untuk mengintip data tenant lain.
   - Hanya filter presentasi non-keamanan (seperti rentang tanggal dalam batas diizinkan atau kategori produk milik tenant tersebut) yang boleh bersifat `editable` dari UI.
3. **Proteksi Iframe, CSP & Origin Whitelist:**
   - Terapkan header `Content-Security-Policy: frame-ancestors https://<domain-aplikasi>` pada server BI embed agar dashboard tidak dapat ditanam ulang (*clickjacking*) oleh domain pihak ketiga yang tidak sah.
   - Nonaktifkan tombol download raw/export massal atau drill-through ke tabel internal pada mode embed bila tidak secara eksplisit diotorisasi.
4. **Isolasi Kapasitas & Caching untuk Trafik Pelanggan:** Traffic embedded analytics berskala sebesar jumlah pengguna web aktif, bukan sekadar tim internal. Wajib arahkan embed ke tabel mart pra-agregasi ter-index `(tenant_id, date)`, aktifkan per-tenant query caching, dan terapkan rate-limit pada endpoint penerbitan embed token.
5. **Konsistensi UX & Freshness:** Samakan zona waktu, format mata uang, dan tampilkan informasi kesegaran data (`_synced_at`) agar pengalaman chart tertanam menyatu dengan aplikasi utama.

### Larangan Keras (Don't)

- **Dilarang menggunakan public link BI tanpa autentikasi** atau memfilter `tenant_id` hanya lewat query string URL iframe yang bisa diubah di DevTools browser.
- **Dilarang menerbitkan embed token dengan masa berlaku berhari-hari/permanen** atau menyimpan signing secret di kode frontend.
- **Dilarang mengizinkan pengguna embed melihat schema explorer, SQL editor, atau daftar koleksi/dashboard internal**.

<!-- checklist -->
- [ ] Token embedded analytics diterbitkan hanya oleh backend terautentikasi dengan masa berlaku singkat (`<= 15 menit`) dan parameter isolasi (`tenant_id`/scope) terkunci server-side.
- [ ] Header `CSP frame-ancestors` membatasi domain aplikasi resmi, dan akses SQL editor/export liar dinonaktifkan pada sesi embed.
- [ ] Query embedded analytics dilayani oleh tabel pra-agregasi ter-index `(tenant_id, ...)` dengan caching per-tenant dan rate-limit pada penerbitan token.
