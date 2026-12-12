---
id: serving/pusher/engine-native-bridge
domain: serving
group: pusher
title: Engine-Native Bridge / Export-Import
description: Transfer langsung memanfaatkan jembatan bawaan engine (DuckDB ATTACH postgres, ClickHouse PostgreSQL engine, BigQuery Export ke COPY, atau SQL internal same-engine) dengan kontrol transaksi dan memori.
order: 62
---

## Engine Push: Engine-Native Bridge / Export-Import

Data didorong dari DWH ke Serving menggunakan fitur konektor atau export-import bawaan engine — seperti **DuckDB `ATTACH ... (TYPE POSTGRES)`**, **ClickHouse `PostgreSQL` table engine**, **BigQuery `EXPORT DATA` ke GCS → PostgreSQL `COPY`**, atau **SQL native internal** pada topologi same-engine.

### Aturan Wajib (Do)

1. **Selalu Muat ke Tabel Staging (`*_next` / `*_stage`) Terlebih Dahulu:** Meskipun bridge mendukung `INSERT INTO pg.serving.tbl SELECT ...`, wajib arahkan penulisan ke tabel staging `*_next` (atau partisi staging), jalankan verifikasi rekonsiliasi + index + `ANALYZE`, baru lakukan swap atomik di sisi Serving DB.
2. **Kontrol Memori & Koneksi Bridge:**
   - **DuckDB `ATTACH postgres`:** Set `SET memory_limit = '...'`, `SET threads = ...`, dan gunakan `SET pg_experimental_filter_pushdown = true` bila membaca; pastikan transaksi tulis tidak dibiarkan terbuka terlalu lama.
   - **ClickHouse → PostgreSQL:** Hindari satu `INSERT INTO postgresql(...)` masif puluhan juta baris dalam 1 transaksi raksasa yang memicu bloat WAL dan timeout; pecah per partisi tanggal atau ekspor Parquet/CSV lalu muat via `COPY`.
   - **BigQuery/Snowflake Export → Serving DB:** Ekspor ke prefix staging bertanda `batch_id`, alirkan file ke `COPY` secara paralel terukur, lalu bersihkan file staging sementara setelah swap sukses.
3. **Kredensial Bridge Aman & Tidak Tercetak:** Bangun string `ATTACH`/koneksi menggunakan Secret Manager / `CREATE SECRET` (DuckDB) atau environment variable — dilarang meletakkan password plaintext di file `.sql` yang masuk Git atau query log.
4. **Konversi Tipe & Timezone Eksplisit di Query Export:** Lakukan `CAST` eksplisit pada query sumber untuk uang (`DECIMAL`/`NUMERIC`), timestamp UTC, dan tipe kompleks (array/JSON) agar tidak gagal atau terpotong saat melintasi bridge lintas-engine.
5. **Deteksi Kegagalan Parsial:** Karena beberapa bridge tidak menjamin transaksi terdistribusi (2PC) antara DWH dan Serving DB, pastikan seluruh operasi penulisan bersifat idempoten (staging bersih per `batch_id`) dan hanya mempromosikan data ke live jika 100% proses selesai tanpa error.

### Larangan Keras (Don't)

- **Dilarang menulis kredensial/password hardcoded** di dalam file `.sql` untuk perintah `ATTACH`, `CREATE SERVER` (FDW), atau fungsi tabel `postgresql(...)`.
- **Dilarang membiarkan konsumen melakukan query live lintas-jaringan melalui Postgres FDW ke DWH** untuk traffic produksi App/BI (memicu latensi tak terduga dan membebani DWH).
- **Dilarang melakukan `INSERT` langsung menimpa tabel live** lewat bridge tanpa tahap staging + rekonsiliasi.

<!-- checklist -->
- [ ] Engine-native bridge hanya menulis ke tabel/partisi staging (`*_next`/`*_stage`), bukan langsung ke tabel live, diikuti rekonsiliasi dan swap atomik.
- [ ] Kredensial bridge disuntikkan melalui secret/env runtime (nol password di file `.sql` atau log) dan tipe data kritis di-`CAST` secara eksplisit.
- [ ] Batas memori, ukuran batch/partisi, dan pembersihan file staging sementara dikonfigurasi untuk mencegah timeout dan bloat.
