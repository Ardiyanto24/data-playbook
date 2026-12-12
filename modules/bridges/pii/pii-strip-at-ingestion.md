---
id: bridges/pii/pii-strip-at-ingestion
domain: bridge
group: pii
title: "PII Policy: Strip / Hash at Ingestion (Strict Privacy)"
description: "Kebijakan privasi ketat (UU PDP / finansial / healthcare): PII mentah dilarang menyentuh DWH maupun Object Storage landing; wajib di-drop, di-salted-hash, atau dienkripsi sejak gerbang Ingestion."
order: 22
conflicts:
  - bridges/pii/pii-none
  - bridges/pii/pii-mask-at-transform
---

<!-- target: ingestion -->
## Governance & PII: Strip at Ingestion (Ingestion)

Di bawah kebijakan privasi ketat, **tidak satu pun byte PII mentah boleh mendarat di Object Storage landing, tabel `raw` DWH, file temporer persisten, maupun DLQ**.

### Aturan Wajib Sanitasi di Gerbang Ingestion
- **Allowlist + Strip/Hash In-Memory Sebelum Menulis:**
  - Terapkan **column allowlist** ketat pada setiap sumber.
  - Transformasi sanitasi wajib berjalan **di memori proses extractor** sebelum menulis ke Parquet/NDJSON/DWH:
    - **Drop** total seluruh field PII yang tidak diperlukan untuk join/analitik (`full_name`, `address`, `national_id`, `dob_exact`).
    - **Salted HMAC-SHA256** (`hmac.new(PII_SALT, normalize(val), sha256)`) untuk identifier yang perlu di-join lintas sumber (`email`, `phone`) — lakukan normalisasi konsisten (lowercase, trim, format E.164 telepon) sebelum hash.
    - Bila terdapat kasus wajib simpan terenkripsi (tokenization vault terpisah), simpan token opak saja di pipeline analitik.
- **Zero PII di Disk Sementara, Log, & DLQ:**
  - Dilarang dump payload mentah ke `/tmp` tanpa pembersihan dan dilarang menulis payload mentah ke tabel/folder `_quarantine` (DLQ hanya boleh menyimpan `batch_id`, `record_key_hash`, `error_code`, `field_name`, tanpa nilai PII mentah).
- **Unit Test Wajib per Extractor:** setiap modul extractor wajib memiliki unit test yang memasukkan fixture berisi PII dummy dan memverifikasi output keluaran bebas 100% dari string PII mentah tersebut.

```python
import hashlib
import hmac

def hash_identifier(raw_value: str | None, salt_bytes: bytes) -> str | None:
    if raw_value is None:
        return None
    normalized = raw_value.strip().lower()
    if not normalized:
        return None
    return hmac.new(salt_bytes, normalized.encode("utf-8"), hashlib.sha256).hexdigest()
```

<!-- checklist -->
- [ ] Seluruh field PII di-drop atau di-HMAC-SHA256 (dengan `PII_SALT`) di memori extractor sebelum menyentuh Object Storage atau tabel `raw`.
- [ ] Log, alert, dan quarantine/DLQ bebas 100% dari payload maupun nilai PII mentah.
- [ ] Setiap extractor memiliki unit test otomatis yang membuktikan tidak ada nilai PII mentah lolos ke output.

<!-- target: warehouse -->
## Governance & PII: Strip at Ingestion (Warehouse)

Warehouse beroperasi sebagai zona **zero-raw-PII** dan tetap memasang detektor pengaman lapis kedua (*defense in depth*).

### Aturan PII di Warehouse
- **Verifikasi Zero-PII di Raw & Mart:** tambahkan test otomatis pada lapisan `raw` dan `mart` yang memindai nama kolom terlarang (`email`, `phone`, `nik`, `ktp`, `address`, `full_name`) serta pola regex email/nomor telepon pada sampel data agar kebocoran dari sumber baru langsung menggagalkan pipeline.
- **Pertahankan Pseudonymization Konsisten:** gunakan kolom hasil hash (`user_email_hmac`) hanya sebagai kunci join teknis internal; untuk Mart/Serving, ganti lagi dengan surrogate key numerik/UUID internal bila konsumen tidak memerlukan hash lintas sumber.

<!-- checklist -->
- [ ] Terdapat automated PII-leak test di Warehouse yang memblokir pipeline jika kolom atau pola nilai PII mentah terdeteksi di `raw` atau `mart`.
- [ ] Kunci join berbasis HMAC diperlakukan sebagai identifier teknis dan tidak digabungkan ulang dengan data identitas eksternal di DWH.

<!-- target: serving -->
## Governance & PII: Strip at Ingestion (Serving)

Serving Store sepenuhnya bebas PII mentah dan tidak menyimpan atribut yang memudahkan re-identifikasi langsung.

### Aturan PII di Serving
- **Minimisasi Data (*Data Minimization*):** hanya push kolom yang benar-benar dibutuhkan oleh query App/BI sesuai kontrak; hindari mengekspos kolom `*_hmac` ke Serving bila `surrogate_id` internal sudah mencukupi.
- **Audit Skema Otomatis:** validasi DDL Serving di CI untuk memastikan tidak ada penambahan kolom berkategori PII tanpa persetujuan privasi tertulis.

<!-- checklist -->
- [ ] Tabel Serving hanya memuat kolom minimal non-PII dan menghindari ekspos kolom hash bila surrogate ID sudah cukup.
- [ ] DDL Serving divalidasi bebas dari penambahan kolom berkategori PII.

<!-- target: consumption -->
## Governance & PII: Strip at Ingestion (Consumption)

Menjamin konsumen BI, aplikasi, maupun analis tidak dapat merekonstruksi identitas individu dari output analitik.

### Aturan PII di Consumption
- **Kontrol Agregasi & K-Anonymity (Bila Relevan):** untuk dashboard analitik eksternal/lintas-organisasi, hindari mengekspos granularitas terlalu sempit yang dapat mengidentifikasi individu tunggal (terapkan threshold minimum agregasi sesuai `CONSUMPTION_SPEC.md`).
- **Akses Terisolasi & Audit Log:** aktifkan audit log query pada Serving DB / Data API agar setiap akses ke data ter-pseudonimisasi tercatat.

<!-- checklist -->
- [ ] View BI dan endpoint Data API tidak mengekspos PII mentah dan mematuhi batas granularitas/agregasi sesuai `CONSUMPTION_SPEC.md`.
- [ ] Audit logging akses query/API aktif untuk melacak seluruh pembacaan data analitik.

<!-- target: ops -->
## Governance & PII: Strip at Ingestion (Infra & Ops)

Pengelolaan kunci kriptografi (`PII_SALT`), pembatasan akses runtime extractor, dan kepatuhan audit menjadi kontrol utama di Ops.

### Aturan Wajib Ops untuk Strip-at-Ingestion
- **Manajemen Kunci `PII_SALT` Ketat:**
  - `PII_SALT` wajib dikelola melalui Secret Manager/Vault dengan akses baca **hanya** untuk runtime extractor Ingestion (DWH, Serving, BI, dan developer tidak boleh punya akses membaca `PII_SALT`).
  - Simpan versi kunci (`PII_SALT_VERSION`) dan rencanakan prosedur rotasi terkontrol bila terjadi kompromi kunci; simpan backup kunci secara terpisah dan terenkripsi dengan akses dual-control.
- **Runtime Extractor Terisolasi:** jalankan extractor di container/pod ephemeral tanpa volume persisten yang menyimpan dump mentah, dengan koneksi TLS penuh ke sumber data.
- **Audit Akses & Compliance Trail:** aktifkan audit log pada Secret Manager setiap kali `PII_SALT` diakses serta verifikasi enkripsi at-rest seluruh storage dan backup.

<!-- checklist -->
- [ ] `PII_SALT` dikelola di Secret Manager/Vault dengan akses baca eksklusif hanya untuk runtime extractor Ingestion.
- [ ] Container/pod extractor bersifat ephemeral tanpa persistensi payload mentah dan seluruh koneksi sumber memakai TLS.
- [ ] Audit log akses secret dan enkripsi at-rest untuk seluruh storage/backup aktif dan terverifikasi.
