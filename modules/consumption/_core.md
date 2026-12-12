---
id: consumption/_core
domain: consumption
group: _core
title: Standar Inti Consumption Layer (App & BI)
description: Aturan wajib zero direct staging access, Data Contract & expand-contract versioning, guardrail query/API (statement_timeout, pooling, pagination), transparansi freshness, dan isolasi jaringan privat/TLS.
order: 0
---

## Standar Inti Consumption Layer (App & BI)

Consumption Layer mengatur bagaimana aplikasi web/mobile, BI Tools, dan analis mengonsumsi data dari Serving Layer secara aman, stabil, cepat, dan tidak pernah rusak mendadak akibat perubahan internal pipeline.

### Aturan Wajib (Do)

1. **Zero Direct Staging / Raw Access:** Konsumen (App, BI, Analis) **hanya** boleh membaca melalui schema/view kontrak resmi (`serving.*` / `bi.*`) atau endpoint Data API yang terdokumentasi di `CONSUMPTION_SPEC.md`. Akses ke tabel `raw.*`, `staging.*`, `intermediate.*`, maupun tabel fisik staging swap (`*_next`, `*_prev`, `*_stage`) wajib diblokir total di level role DB dan API.
2. **Data Contract & Expand-Contract Versioning:**
   - Setiap view kontrak atau skema respons API bersifat **backward-compatible**.
   - Penambahan kolom/field baru bersifat opsional (additive) dan aman bagi klien lama.
   - Perubahan breaking (rename/drop kolom, ubah tipe data, atau ubah definisi satuan/grain KPI) **wajib** melalui versi baru (`v2` view atau `/v2/...` endpoint) disertai periode transisi (*deprecation window*) hingga seluruh konsumen bermigrasi.
3. **Query & API Guardrails Wajib:**
   - **Database:** Setiap role konsumen wajib memiliki `statement_timeout` (mis. `15s`–`30s`), `idle_in_transaction_session_timeout`, batas `CONNECTION LIMIT`, dan mengakses Serving DB melalui **connection pooler** (PgBouncer / pool aplikasi terukur).
   - **Data API:** Setiap endpoint daftar/list wajib memiliki **pagination** (cursor atau limit/offset dengan `max_limit` keras, mis. `<= 100`–`500` baris per halaman), validasi rentang tanggal maksimum, dan rate-limiting.
4. **Freshness Transparency (`_synced_at`):** Setiap tampilan dashboard, respons Data API (via header/field `data_as_of` / `synced_at_utc`), dan view konsumen wajib mengekspos informasi kesegaran data dari `_synced_at` / `serving_sync_status` agar pengguna bisnis selalu mengetahui kapan angka terakhir diperbarui (dan apakah ada keterlambatan SLA).
5. **Isolasi Jaringan Privat & TLS:** Koneksi ke Serving DB wajib berada di jaringan privat/VPC/Docker internal/VPN dan dienkripsi dengan **TLS (`sslmode=require` atau `verify-full`)**. Port Serving DB tidak pernah dibuka langsung ke internet publik.
6. **Konsistensi Presisi Uang & Zona Waktu:** Nilai uang di API/view disajikan konsisten (string desimal / `NUMERIC` atau integer minor-unit + kode mata uang ISO, bukan float biner). Timestamp disimpan dalam UTC; konversi ke zona waktu bisnis (mis. `Asia/Jakarta`) dilakukan secara eksplisit dan terdokumentasi seragam di seluruh konsumen.

### Larangan Keras (Don't)

- **Dilarang memberikan izin `INSERT`, `UPDATE`, `DELETE`, `TRUNCATE`, atau `CREATE`** kepada role konsumen BI/App pada Serving DB.
- **Dilarang melakukan `SELECT *` tanpa `LIMIT` atau endpoint API tanpa pagination** pada tabel transaksi/fakta.
- **Dilarang mengubah nama kolom atau tipe data di view/API aktif secara sepihak** tanpa versi baru dan pemberitahuan masa transisi.
- **Dilarang mengekspos port Serving DB langsung ke internet publik** atau terhubung tanpa TLS di jaringan lintas-host.

<!-- checklist -->
- [ ] Konsumen hanya mengakses view kontrak (`serving.*`/`bi.*`) atau endpoint Data API tanpa akses sedikit pun ke `raw`/`staging` maupun tabel fisik `*_next`/`*_prev`.
- [ ] Perubahan skema mengikuti disiplin Data Contract & expand-contract versioning (`v1`/`v2` + masa transisi), bukan rename/drop kolom sepihak.
- [ ] Guardrail `statement_timeout`, `CONNECTION LIMIT`, connection pooling, dan pagination wajib (`max_limit`) telah aktif untuk semua jalur akses.
- [ ] Metadata kesegaran data (`_synced_at` / `data_as_of` UTC) diekspos transparan ke App dan BI.
- [ ] Serving DB hanya dapat diakses melalui jaringan privat/VPN dengan enkripsi TLS (nol port publik).
