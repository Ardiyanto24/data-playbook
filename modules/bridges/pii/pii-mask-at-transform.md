---
id: bridges/pii/pii-mask-at-transform
domain: bridge
group: pii
title: "PII Policy: Mask / Hash at Transform"
description: PII boleh mendarat di schema raw/landing terkunci ketat, lalu wajib di-mask, salted-hash, atau tokenize di lapisan Staging/Silver sehingga tidak pernah tampil mentah di Mart, Serving, maupun Consumption.
order: 21
conflicts:
  - bridges/pii/pii-none
  - bridges/pii/pii-strip-at-ingestion
---

<!-- target: ingestion -->
## Governance & PII: Mask at Transform (Ingestion)

Data pribadi (PII) diizinkan mendarat apa adanya di zona `raw`/landing yang terkunci ketat untuk kebutuhan audit/re-processing, namun wajib ditandai jelas dan dilarang bocor ke log maupun DLQ tak terlindungi.

### Aturan PII di Ingestion
- **Daftar Kolom PII Terdokumentasi:** rujuk daftar field PII resmi di `docs/spec/PROJECT_SPEC.md` (mis. `email`, `phone`, `full_name`, `national_id`, `address`).
- **Zero PII in Logs & Alerts:** structured logger dan pesan error/webhook dilarang mencetak nilai field PII (redact/mask sebelum log; log hanya boleh mencatat ID internal/hash atau pesan error skema tanpa isi baris mentah).
- **Quarantine/DLQ Terkunci Setara Raw:** bila memakai quarantine/DLQ, tabel/prefix `_quarantine` wajib berada di schema/bucket berizin ketat yang sama dengan `raw` serta memiliki kebijakan retensi pendek (mis. 14–30 hari).

<!-- checklist -->
- [ ] Log Ingestion, error trace, dan pesan alert bebas 100% dari nilai field PII mentah.
- [ ] Landing raw dan quarantine/DLQ ditempatkan pada schema/bucket terkunci ketat yang terpisah dari akses analitik umum.

<!-- target: warehouse -->
## Governance & PII: Mask at Transform (Warehouse)

PII hanya boleh hidup di schema `raw`/`bronze` yang terkunci; mulai dari lapisan `staging`/`silver` ke atas, setiap field PII wajib dibuang, di-mask, atau di-hash deterministik.

### Aturan Wajib Transformasi PII
- **Kunci Ketat Schema Raw:** hanya service account `dwh_ingestor` (write) dan `dwh_transformer` (read) yang boleh mengakses `raw`/`bronze`; analyst, BI, dan role konsumsi **dilarang keras** mendapat `SELECT` di `raw`.
- **Transformasi Wajib di Staging/Silver:**
  - **Joinable Identifier (mis. email/telepon untuk dedup lintas sumber):** gunakan **HMAC-SHA256 / SHA-256 dengan `PII_SALT`** (salted hash deterministik) — jangan gunakan MD5/SHA-1 tanpa salt karena rentan rainbow table.
  - **Display Terbatas (bila perlu untuk support):** lakukan masking parsial deterministik (mis. `mask_email` -> `a***@domain.com`, 4 digit terakhir telepon).
  - **Field Tidak Dibutuhkan Analitik (alamat lengkap, NIK, tanggal lahir penuh):** drop total dari Staging/Silver, atau generalisasi (mis. kota/provinsi saja, tahun lahir/kelompok usia).
- **Test Anti-Kebocoran PII:** tambahkan test otomatis di Warehouse yang memastikan kolom di lapisan Mart/Gold tidak mengandung pola PII mentah (mis. tidak ada karakter `@` pada kolom `email_hash` atau tidak ada nama kolom PII mentah di schema Mart).

<!-- checklist -->
- [ ] Akses `raw`/`bronze` terkunci hanya untuk service account Ingestion dan Transformasi (nol akses untuk analyst/BI).
- [ ] Seluruh field PII di-drop, di-mask, atau di-salted-hash (SHA-256 + `PII_SALT`) pada lapisan Staging/Silver sehingga tidak pernah muncul mentah di Mart/Gold.
- [ ] Tersedia test validasi yang memastikan tabel Mart bebas dari nilai PII mentah.

<!-- target: serving -->
## Governance & PII: Mask at Transform (Serving)

Serving Store hanya menerima data yang sudah di-mask/hash dari Mart DWH — dilarang keras menarik langsung dari tabel `raw`.

### Aturan PII di Serving
- **Sumber Push Wajib dari Mart/Gold:** loader Serving hanya boleh membaca schema Mart/Gold yang telah lolos sanitasi PII, tidak pernah diberi hak `SELECT` ke schema `raw`.
- **Validasi Daftar Kolom Serving:** DDL/kontrak Serving hanya menyertakan kolom tersanitasi (`customer_hash`, `email_masked`, `city`); dilarang menambahkan kolom PII mentah ke tabel Serving atau Redis cache.

<!-- checklist -->
- [ ] Role loader Serving tidak memiliki akses `SELECT` ke schema `raw`/`bronze` dan hanya membaca Mart/Gold tersanitasi.
- [ ] Seluruh tabel Serving Store bebas dari nilai PII mentah.

<!-- target: consumption -->
## Governance & PII: Mask at Transform (Consumption)

Aplikasi, BI Tools, dan Ad-Hoc Analyst hanya melihat representasi tersanitasi/anonim dari data pelanggan.

### Aturan PII di Consumption
- **Curated View & API Bebas PII Mentah:** view BI (`bi.*`) dan skema respons OpenAPI hanya mengekspos surrogate key/hash atau nilai ter-mask.
- **Anti Re-Identification di Export:** batasi fitur export CSV/Excel massal di BI Tools dan pastikan kombinasi atribut yang diekspos tidak melanggar klasifikasi privasi di `PROJECT_SPEC.md`.

<!-- checklist -->
- [ ] Seluruh view BI dan endpoint Data API hanya mengekspos field tersanitasi/hash tanpa PII mentah.
- [ ] Hak export massal pada BI Tools dan akses Ad-Hoc dibatasi hanya pada schema Mart/Serving tersanitasi.

<!-- target: ops -->
## Governance & PII: Mask at Transform (Infra & Ops)

Pengamanan `PII_SALT`, isolasi akses raw, retensi backup, dan enkripsi menjadi tanggung jawab operasional kritis.

### Aturan Wajib Ops untuk PII Mask-at-Transform
- **Isolasi `PII_SALT` dari Backup DB:** simpan `PII_SALT` / kunci HMAC secara terpisah di Secret Manager / vault tersendiri — **dilarang** menyimpan `PII_SALT` di dalam tabel konfigurasi DWH atau dalam bundel backup database yang sama.
- **Enkripsi At-Rest & In-Transit:** wajib aktifkan enkripsi disk/bucket (AES-256/KMS) pada Object Storage landing, DWH `raw`, dan seluruh file backup.
- **Retensi Raw & Hak Penghapusan (Right to Erasure):** terapkan kebijakan lifecycle/retensi pada bucket landing dan tabel `raw` sesuai regulasi (mis. UU PDP), serta siapkan prosedur hapus/purge berdasarkan subject ID bila diminta.
- **Environment Isolation:** dilarang menyalin dump schema `raw` produksi ke laptop developer atau environment `dev` (gunakan data sintetis untuk `dev`).

<!-- checklist -->
- [ ] `PII_SALT` tersimpan di Secret Manager terpisah dari backup database/DWH dan tidak pernah tercatat di kode maupun log.
- [ ] Landing storage, schema `raw`, dan backup terenkripsi at-rest dengan kebijakan retensi serta larangan copy dump `raw` produksi ke `dev`.
