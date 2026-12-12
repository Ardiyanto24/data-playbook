---
id: ingestion/bad-records/quarantine-dlq
domain: ingestion
group: bad-records
title: Quarantine / Dead-Letter Queue (DLQ)
description: Pemisahan baris cacat ke tabel atau folder _quarantine beserta alasan error sambil tetap memuat baris valid, dilengkapi batas ambang kegagalan dan alur replay
order: 81
conflicts:
  - ingestion/bad-records/fail-all
---

## Penanganan Data Rusak: Quarantine / Dead-Letter Queue (DLQ)

Gunakan kebijakan `quarantine-dlq` untuk sumber eksternal, file CSV/Excel, API, atau webhook di mana beberapa baris cacat tidak boleh menghentikan ketersediaan jutaan baris valid lainnya — namun tetap wajib terlacak tanpa kehilangan data diam-diam:

1. **Skema Tabel / Folder `_quarantine` Standar:**
   - Setiap baris yang gagal validasi wajib dialihkan (tidak boleh di-drop diam-diam) ke tujuan karantina terdedikasi (`raw._quarantine` atau prefix `quarantine/<source>/<resource>/dt=YYYY-MM-DD/`) dengan struktur kolom tetap:
     - `_quarantined_at`: timestamp **UTC** saat baris dikarantina.
     - `_source`, `_resource`, `_batch_id`, `_file_name` (jika berbasis file).
     - `_record_ref`: referensi teknis baris (`_record_id`, `_file_row_number`, atau `_offset`).
     - `_error_code` & `_error_reason`: kategori dan penjelasan ringkas kegagalan validasi.
     - `_raw_payload`: payload asli utuh (string/JSON) agar dapat diinspeksi dan di-replay setelah perbaikan.
     - `_status`: status tindak lanjut (`pending`, `replayed`, `ignored`).

2. **Circuit Breaker Ambang Batas Kegagalan (Anti-Silent Outage):**
   - **Dilarang** membiarkan seluruh batch masuk ke karantina tanpa menggagalkan job (mis. akibat perubahan format menyeluruh di sumber atau bug parser).
   - Wajib pasang **quarantine threshold circuit breaker** eksplisit per resource (mis. jika `rows_quarantined / rows_extracted > 5%` atau `rows_quarantined > max_abs_threshold`, **tetap gagalkan seluruh batch** seperti `fail-all` dan picu alert Critical).
   - Meski di bawah ambang batas, setiap run dengan `rows_quarantined > 0` wajib mencatat jumlahnya pada field log `rows_quarantined` dan mengirim notifikasi Warning agar tidak menumpuk terlupakan.

3. **Alur Replay & Retensi Karantina:**
   - Sediakan prosedur atau command replay terukur untuk memproses ulang record berstatus `pending` di `_quarantine` setelah perbaikan sumber/parser, lalu menandainya `replayed` secara idempoten.
   - Terapkan kebijakan retensi dan proteksi akses pada `_quarantine` setara dengan data `raw` (terutama jika payload mentah berpotensi memuat data sensitif).

<!-- checklist -->
- [ ] Baris cacat dialihkan ke tabel/folder `_quarantine` dengan metadata lengkap (`_quarantined_at`, `_source`, `_resource`, `_batch_id`, `_error_code`, `_error_reason`, `_raw_payload`) dan tidak pernah di-drop diam-diam
- [ ] Circuit breaker ambang batas karantina aktif (bila rasio/jumlah baris cacat melebihi threshold, seluruh batch digagalkan dengan alert Critical)
- [ ] Field `rows_quarantined` tercatat di structured log setiap run, memicu alert Warning bila > 0, dan tersedia alur replay idempoten serta proteksi akses pada store karantina
