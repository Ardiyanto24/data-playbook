---
id: ingestion/_core
domain: ingestion
group: _core
title: Ingestion Core
description: Standar inti ingestion (raw immutable + audit metadata, idempotency, watermark, anti-OOM, retry/backoff, proteksi OLTP, logging terstruktur, dan batas multi-engine)
order: 0
---

## Prinsip Inti & Standar Operasional Ingestion

Seluruh pipeline penarikan data wajib mematuhi aturan dasar berikut tanpa pengecualian:

1. **Raw Immutable & Kolom Audit Wajib:**
   - Lapisan ingestion hanya memindahkan data mentah dari sumber ke zona raw/landing; **dilarang** mengubah logika bisnis, melakukan agregasi KPI, atau memfilter baris bisnis secara diam-diam saat extract/load.
   - Setiap record/tabel raw wajib menyertakan kolom audit teknis berawalan underscore:
     - `_ingested_at`: timestamp **UTC** saat data dimuat (`TIMESTAMPTZ` / ISO-8601 UTC).
     - `_source`: nama sistem sumber yang stabil (mis. `erp_postgres`, `marketplace_api`).
     - `_resource`: nama tabel/endpoint/entitas sumber (mis. `orders`, `invoices`).
     - `_batch_id` (atau `_file_name` untuk sumber berbasis file): identitas unik eksekusi/berkas sumber untuk pelacakan & rollback per batch.
   - Simpan nilai uang sebagai `NUMERIC`/`DECIMAL` atau integer minor-unit (atau string mentah di raw); **dilarang** memaksa konversi ke `FLOAT`/`DOUBLE` saat ingestion.

2. **Idempotency & Backfill-Safe (Matriks Write Disposition):**
   - Menjalankan ulang (*re-run*) rentang waktu atau partisi yang sama **tidak boleh** menghasilkan baris duplikat atau data parsial. Terapkan matriks write disposition berikut sesuai pola tarik:

| Pola Tarik | Write Disposition Wajib | Mekanisme Aman |
|---|---|---|
| Full Refresh | Atomic Replace / Swap | Muat ke tabel/prefix staging lalu tukar atomik (`RENAME`/swap) atau `TRUNCATE + INSERT` dalam satu transaksi pada tabel raw non-serving |
| Incremental Batch | Delete-Insert by Partition / Staging+Merge | Hapus partisi target atau muat ke staging lalu `MERGE`/`ON CONFLICT` berdasarkan primary key + watermark |
| Sliding-Window Re-sync | Partition Overwrite / Staging+Merge | Timpa bersih rentang partisi H-N hari atau `MERGE` idempoten tanpa menggeser watermark di luar batas aman |
| Append-Only / Event / CDC | Append + Dedup Key | Tulis append-only dengan `_ingested_at` + event/offset ID unik agar deduplikasi di DWH bersifat deterministik |

3. **State, Watermark & Eksekusi Partition-Driven:**
   - State dan watermark wajib di-key per kombinasi **`(source, resource_group)`** (bukan global per aplikasi dan bukan file lokal ephemeral di dalam container tanpa volume/store persisten).
   - Utamakan eksekusi **partition-driven**: terima parameter jendela waktu eksplisit (`start_at`, `end_at`, atau `partition_date`) dari orchestrator/CLI agar backfill historis dapat dijalankan ulang secara deterministik dan paralel. **Dilarang** mengandalkan `datetime.now()` mentah sebagai batas query tanpa opsi override eksplisit.
   - Perbarui state/watermark **hanya setelah** seluruh batch berhasil ditulis dan diverifikasi di target (commit-after-load).

4. **Anti-OOM, Streaming & Resilience Jaringan:**
   - **Wajib streaming/chunking** (batch/cursor/generator dengan ukuran chunk terukur, mis. 5.000–50.000 baris atau batas byte per chunk). **Dilarang** memuat seluruh tabel besar, hasil API banyak halaman, atau file berukuran gigabyte ke dalam RAM sekaligus (`fetchall()`, `pd.read_csv()` penuh tanpa `chunksize`).
   - Setiap koneksi HTTP dan database wajib menetapkan **connect timeout** dan **read/statement timeout** secara eksplisit.
   - Terapkan retry dengan **exponential backoff + jitter** hanya untuk *transient error* (`429`, `5xx`, timeout jaringan, deadlock sementara). **Dilarang** melakukan retry tanpa batas pada error klien (`400`, `401`, `403`, `404`) atau pelanggaran kontrak skema.
   - Saat menerima HTTP `429 Too Many Requests`, wajib mematuhi header `Retry-After` sebelum mencoba ulang.

5. **Proteksi Sistem Sumber (OLTP & API Eksternal):**
   - Penarikan dari database OLTP produksi wajib diarahkan ke **read-replica** bila tersedia, atau memakai query yang memanfaatkan index (watermark/PK) dengan ukuran batch kecil dan jeda/throttling terukur agar tidak memicu *full table scan*, *long-running transaction*, atau lonjakan CPU/IOPS di database operasional.
   - Terapkan batas konkurensi (*concurrency cap*) dan rate-limit per sistem sumber.

6. **Observability Minimum (Structured Logging):**
   - Setiap eksekusi ingestion wajib mencetak structured JSON log ringkasan di akhir run (baik sukses maupun gagal) dengan field wajib: `source`, `resource`, `batch_id`, `rows_extracted`, `rows_loaded`, `rows_quarantined`, `watermark_from`, `watermark_to`, `duration_ms`, dan `status`.
   - **Dilarang** mencetak API key, token OAuth, header `Authorization`, password DB, atau payload data sensitif mentah ke log.

7. **Batas Peran Multi-Engine (Boundary Documentation):**
   - Jika proyek menggunakan lebih dari satu engine ingestion (mis. `dlt` untuk API eksternal + `COPY`/Sling untuk database OLTP + CDC Engine untuk tabel transaksi kritis), wajib mendokumentasikan matriks pemetaan `source -> resource -> engine` secara eksplisit di spesifikasi ingestion agar tidak ada sumber yang ditarik ganda oleh dua engine berbeda.

<!-- checklist -->
- [ ] Data raw disimpan immutable tanpa perubahan logika bisnis dan menyertakan kolom audit `_ingested_at` (UTC), `_source`, `_resource`, serta `_batch_id`/`_file_name`
- [ ] Write disposition idempoten & backfill-safe (re-run window yang sama tidak menciptakan duplikasi) serta state/watermark di-key per `(source, resource_group)` dan diperbarui setelah load sukses
- [ ] Ekstraksi memakai streaming/chunking anti-OOM, timeout eksplisit, retry exponential backoff + jitter (hanya transient error), dan mematuhi header `429 Retry-After`
- [ ] Sumber OLTP dilindungi (read-replica atau query ter-index dengan batch terukur) dan structured log mencatat `source`, `resource`, `rows_extracted`, `rows_loaded`, `rows_quarantined`, `watermark_from`, `watermark_to`, serta `duration_ms`
- [ ] Bila memakai lebih dari satu engine ingestion, batas kepemilikan sumber per engine terdokumentasi tegas tanpa tumpang tindih
