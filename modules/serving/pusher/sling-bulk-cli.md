---
id: serving/pusher/sling-bulk-cli
domain: serving
group: pusher
title: Sling / Bulk CLI Pusher
description: Transfer bulk berkecepatan tinggi DWH ke Serving menggunakan Sling atau bulk CLI deklaratif dengan replication YAML terversi, mode aman, dan post-hook rekonsiliasi.
order: 61
---

## Engine Push: Sling / Bulk CLI

Transfer data dari DWH (ClickHouse, BigQuery, Snowflake, DuckDB, Postgres, atau Parquet S3) ke Serving Store dilakukan menggunakan **Sling** (atau bulk CLI deklaratif sejenis) berbasis file spesifikasi YAML untuk throughput tinggi tanpa menulis boilerplate streaming manual.

### Aturan Wajib (Do)

1. **Replication YAML Terversi di Git:** Seluruh konfigurasi stream (`serving/sling/<group>.yaml`) wajib tersimpan di Git dengan `defaults` eksplisit (kolom, pemetaan tipe data, `mode`, dan `target_options`). Dilarang menjalankan perintah ad-hoc CLI di produksi dengan flag yang berbeda dari konfigurasi repo.
2. **Pemetaan Mode Aman (Zero-Downtime):**
   - Jangan gunakan `mode: truncate` langsung pada tabel serving live!
   - Untuk full refresh: arahkan target ke tabel staging (`serving.<tbl>_next`) menggunakan `mode: full-refresh`, lalu jalankan hook/skrip pasca-load (index, rekonsiliasi, `ANALYZE`, dan atomic `RENAME` ke live).
   - Untuk incremental: gunakan `mode: incremental` dengan `primary_key` dan `update_key` deterministik, atau load ke staging lalu `MERGE` / `REPLACE PARTITION` via SQL post-hook.
3. **Explicit Column Typing & Anti-Float:** Definisikan `columns` override secara eksplisit di YAML Sling untuk kolom uang (`decimal(18,2)` / `numeric`) dan timestamp (`timestamptz`) agar inferensi otomatis antar-engine tidak menurunkan presisi angka.
4. **Kredensial via Environment Variables:** Jangan tulis password, DSN, atau service account JSON di file YAML Sling. Referensikan koneksi melalui environment variable (`SLING_CONNS` / env profile) yang disuntikkan saat runtime.
5. **Pin Versi Binary & Validasi Rekonsiliasi:** Pin versi exact binary `sling` di `Dockerfile`/CI (dilarang auto-download `latest` saat runtime), dan wajib pasang langkah validasi rekonsiliasi row count + sum metrik setelah perintah `sling run` selesai sebelum swap dieksekusi.

### Larangan Keras (Don't)

- **Dilarang memakai `mode: truncate` langsung ke tabel serving live** yang sedang dibaca App/BI.
- **Dilarang menyimpan kredensial koneksi di dalam file `replication.yaml`** atau repo Git.
- **Dilarang membiarkan Sling menjalankan `full-refresh` tanpa membungkusnya dengan mekanisme swap dan re-apply index/grant**.

<!-- checklist -->
- [ ] Seluruh konfigurasi stream Sling tersimpan sebagai file YAML terversi di Git dengan pemetaan tipe data eksplisit (terutama `DECIMAL`/`TIMESTAMPTZ`).
- [ ] Sling tidak pernah menulis dengan `mode: truncate` langsung ke tabel live; pembaruan melewati tabel staging `*_next` diikuti rekonsiliasi, index, dan swap atomik.
- [ ] Versi binary Sling di-pin secara eksplisit dan kredensial hanya disuntikkan lewat environment variable runtime.
