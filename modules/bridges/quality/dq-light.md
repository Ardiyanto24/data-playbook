---
id: bridges/quality/dq-light
domain: bridge
group: quality
title: Data Quality Light (MVP)
description: "Disiplin kualitas data ringan untuk MVP: smoke check di Ingestion, not_null & unique primary key di Warehouse, cek row count Serving, dan gate dasar di Orchestration & CI."
order: 10
conflicts:
  - bridges/quality/dq-standard
  - bridges/quality/dq-strict
---

<!-- target: ingestion -->
## Disiplin Data Quality: Light (Ingestion)

Validasi ringan namun wajib pada setiap eksekusi penarikan data agar batch kosong/rusak parah tidak langsung lolos ke DWH.

### Aturan DQ Light di Ingestion
- **Smoke Check Pasca-Extract:** verifikasi bahwa koneksi berhasil, respons tidak terpotong (*truncation check* pada pagination/file), dan struktur kolom kunci minimal hadir (`id`, timestamp watermark).
- **Zero-Row Guard:** bila job biasanya menarik data namun menghasilkan `0` baris secara tak terduga (kecuali memang jendela waktu tanpa transaksi yang valid), catat `WARNING` terstruktur di log.
- **Catat Metrik Dasar:** log wajib mencatat `rows_extracted`, `rows_loaded`, dan `duration_ms` di akhir tiap run.

<!-- checklist -->
- [ ] Setiap job Ingestion memeriksa kelengkapan kolom kunci dan mencatat `rows_extracted`/`rows_loaded` di log terstruktur.
- [ ] Terdapat smoke check terhadap respons terpotong atau kegagalan parsing fatal sebelum menulis ke raw/landing.

<!-- target: warehouse -->
## Disiplin Data Quality: Light (Warehouse)

Fokus pada integritas kunci utama dan keabsahan metrik inti tanpa overhead test berlebihan pada tahap MVP.

### Aturan DQ Light di Warehouse
- **Primary Key Wajib Teruji:** setiap model inti/Mart yang dikonsumsi downstream wajib memiliki test `not_null` dan `unique` pada primary key / grain key-nya.
- **Anti-Null pada Kolom Kunci Bisnis:** pasang `not_null` pada kolom tanggal utama (`*_date` / `*_at`) dan nilai transaksi utama pada tabel Mart.
- **Validasi Setelah Transformasi:** jalankan uji kualitas secara otomatis tepat setelah model dibangun (mis. `dbt build` atau skrip SQL assert).

<!-- checklist -->
- [ ] Seluruh tabel Mart utama memiliki uji `not_null` dan `unique` pada primary key / grain key.
- [ ] Kolom tanggal utama dan metrik kunci pada Mart terlindungi pengecekan `not_null` pasca-build.

<!-- target: serving -->
## Disiplin Data Quality: Light (Serving)

Verifikasi cepat sebelum Serving dipublikasikan ke App/BI agar tabel tidak pernah kosong atau timpang drastis.

### Aturan DQ Light di Serving
- **Row Count Check DWH vs Staging Serving:** sebelum melakukan atomic swap (atau tepat setelah load), pastikan jumlah baris pada tabel staging Serving sesuai dengan jumlah baris sumber Mart DWH (dan tidak nol secara tak terduga).
- **Abort Swap on Mismatch:** bila jumlah baris tidak cocok atau tabel staging gagal dibuat, batalkan swap sehingga tabel aktif lama tetap melayani App/BI.

<!-- checklist -->
- [ ] Setiap proses push Serving memverifikasi kesesuaian row count antara Mart DWH dan tabel staging Serving.
- [ ] Ketidakcocokan row count otomatis membatalkan swap dan menjaga tabel aktif sebelumnya tetap utuh.

<!-- target: orchestration -->
## Disiplin Data Quality: Light (Orchestration)

Pastikan kegagalan validasi dasar langsung menghentikan alur ke Serving.

### Aturan DQ Light di Orchestration
- **Blocking Test Step:** tempatkan eksekusi uji kunci Mart (`dbt test` / SQL check) sebagai task terpisah atau bagian dari `dbt build` tepat sebelum `push_serving`; kegagalan test wajib menghentikan downstream dan mengirim failure alert.

<!-- checklist -->
- [ ] Task uji kualitas Mart diposisikan sebagai gate wajib sebelum task `push_serving` dieksekusi.
- [ ] Kegagalan gate membatalkan downstream dan memicu notifikasi kegagalan pipeline.

<!-- target: git -->
## Disiplin Data Quality: Light (Git & CI)

Guardrail minimal di CI agar model baru tidak masuk ke branch utama tanpa uji kunci dasar.

### Aturan DQ Light di CI
- **Syntax & Compile Check:** CI wajib memverifikasi lint SQL/Python dan compile/parse model transformasi (`dbt parse` / `sqlmesh plan --dry-run` / `pytest` smoke test).
- **Review Coverage Minimum:** setiap penambahan tabel Mart baru pada PR wajib menyertakan minimal definisi test `unique` dan `not_null` pada primary key-nya.

<!-- checklist -->
- [ ] CI menjalankan lint dan parse/compile check terhadap kode Ingestion dan Warehouse di setiap PR.
- [ ] PR yang menambah model Mart baru wajib menyertakan uji `unique` dan `not_null` pada primary key.
