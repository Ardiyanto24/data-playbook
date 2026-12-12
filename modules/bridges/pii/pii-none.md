---
id: bridges/pii/pii-none
domain: bridge
group: pii
title: "PII Policy: None (Non-PII Data)"
description: Proyek tidak memproses data pribadi sensitif; tetap menegakkan prinsip least privilege dasar, pencegahan kebocoran tidak sengaja, dan verifikasi bebas PII.
order: 20
conflicts:
  - bridges/pii/pii-mask-at-transform
  - bridges/pii/pii-strip-at-ingestion
---

<!-- target: ingestion -->
## Governance & PII: Non-PII (Ingestion)

Proyek ini dideklarasikan tidak menarik data pribadi sensitif (PII), namun pipeline tetap wajib mencegah penarikan field PII secara tidak sengaja.

### Aturan Dasar di Ingestion
- **Explicit Column Allowlist:** saat menarik data dari tabel OLTP atau payload API, pilih hanya kolom operasional/analitik yang diperlukan — hindari menarik seluruh kolom secara membabi buta bila tabel sumber juga berisi kolom identitas personal (`nik`, `phone`, `email`, `address`).
- **Eskalasi Perubahan Scope:** bila suatu saat sumber baru mulai membawa data PII, hentikan penarikan kolom tersebut dan eskalasikan untuk beralih ke kebijakan `pii-mask-at-transform` atau `pii-strip-at-ingestion`.

<!-- checklist -->
- [ ] Query/extractor hanya menarik kolom yang dibutuhkan dan tidak menarik kolom identitas pribadi dari sumber secara tidak sengaja.
- [ ] Log Ingestion tidak mencetak payload mentah record yang berpotensi mengandung kredensial atau data sensitif.

<!-- target: warehouse -->
## Governance & PII: Non-PII (Warehouse)

Menjaga seluruh tabel DWH tetap bersih dari kolom PII tidak terduga serta menerapkan pemisahan hak akses standar.

### Aturan Dasar di Warehouse
- **Verifikasi Skema Bebas PII:** dilarang membuat atau mengekspor kolom identitas personal mentah pada model Staging/Mart.
- **Least Privilege Schema:** pisahkan kredensial tulis transformasi (`dwh_transformer`) dari kredensial baca (`dwh_reader`).

<!-- checklist -->
- [ ] Model Staging dan Mart bebas dari kolom identitas personal mentah.
- [ ] Role tulis transformasi DWH dipisahkan dari role baca sesuai prinsip least privilege.

<!-- target: serving -->
## Governance & PII: Non-PII (Serving)

Menjaga tabel Serving hanya memuat data analitik/operasional sesuai kontrak tanpa paparan kolom internal atau rahasia.

### Aturan Dasar di Serving
- **Curated Columns Only:** tabel Serving hanya berisi kolom terpublikasi dari Mart DWH; jangan ikut menyalin kolom debug, token, atau metadata kredensial.
- **Role Loader Terpisah:** akun pusher Serving hanya memiliki hak tulis pada schema Serving target, bukan superuser DB.

<!-- checklist -->
- [ ] Tabel Serving hanya memuat kolom kontrak terpublikasi tanpa field debug/internal sensitif.
- [ ] Akun loader Serving memakai role non-superuser dengan hak terbatas pada schema target.

<!-- target: consumption -->
## Governance & PII: Non-PII (Consumption)

Walaupun tanpa PII, akses konsumen tetap wajib mengikuti isolasi role dan kontrol jaringan dasar.

### Aturan Dasar di Consumption
- **Read-Only Access:** seluruh konsumen BI, App, dan Analyst hanya mendapatkan hak `SELECT` (atau endpoint API `GET`) tanpa izin modifikasi data.
- **Audit Perubahan Scope:** dokumentasikan di `PROJECT_SPEC.md` bila suatu saat dibutuhkan kolom identitas pengguna agar kebijakan PII ditingkatkan sebelum implementasi.

<!-- checklist -->
- [ ] Seluruh konsumen hanya memiliki akses read-only pada view/endpoint kontrak.
- [ ] Tidak ada kredensial atau data internal rahasia yang terekspos melalui view BI maupun respons API.

<!-- target: ops -->
## Governance & PII: Non-PII (Infra & Ops)

Kontrol keamanan dasar infrastruktur tetap wajib aktif meskipun dataset tidak mengandung PII.

### Aturan Dasar di Ops
- **Isolasi Jaringan & Enkripsi Transit:** seluruh koneksi antar-layanan data menggunakan jaringan privat/VPN + TLS, tanpa mengekspos port database ke internet publik.
- **Backup Terenkripsi & Secret Hygiene:** backup database dan file konfigurasi tetap terenkripsi dan bebas kredensial hardcode di repositori.

<!-- checklist -->
- [ ] Port database dan layanan internal data tidak terekspos publik dan memakai enkripsi transit (TLS/VPN).
- [ ] Backup DWH/Serving terenkripsi dan kredensial akses terkelola aman sesuai prinsip least privilege.
