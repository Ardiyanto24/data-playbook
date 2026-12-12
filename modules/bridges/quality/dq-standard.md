---
id: bridges/quality/dq-standard
domain: bridge
group: quality
title: Data Quality Standard (Produksi)
description: "Disiplin kualitas data standar produksi: validasi skema di Ingestion, full schema + source freshness + unit test di Warehouse, rekonsiliasi count & sum di Serving, serta quality gate di Orchestration & CI."
order: 11
conflicts:
  - bridges/quality/dq-light
  - bridges/quality/dq-strict
---

<!-- target: ingestion -->
## Disiplin Data Quality: Standard (Ingestion)

Validasi skema dan integritas record dijalankan sejak gerbang masuk agar anomali sumber terdeteksi cepat sebelum mencemari DWH.

### Aturan DQ Standard di Ingestion
- **Validasi Skema Terstruktur:** validasi payload/batch dengan **Pydantic, Pandera, atau JSON Schema** terhadap tipe data wajib, format timestamp, dan field mandatory sesuai kebijakan `schema-drift` aktif.
- **Metrik Kualitas Batch:** catat `rows_extracted`, `rows_valid`, `rows_quarantined`, `null_rate` kolom kunci, dan `watermark_from/to` di log terstruktur.
- **Ambang Batas Bad Records:** bila memakai quarantine/DLQ, tetapkan ambang gagal (mis. `rows_quarantined / rows_extracted > 5%`) yang menggagalkan job + memicu alert agar kerusakan masif sumber tidak lolos diam-diam.

<!-- checklist -->
- [ ] Setiap sumber divalidasi skema dan tipe kolom wajibnya menggunakan Pydantic/Pandera/JSON Schema di gerbang Ingestion.
- [ ] Job mencatat metrik kualitas (`rows_extracted`, `rows_valid`, `rows_quarantined`) dan gagal otomatis bila rasio bad records melampaui ambang batas.

<!-- target: warehouse -->
## Disiplin Data Quality: Standard (Warehouse)

Seluruh lapisan Staging/Silver hingga Mart/Gold dilengkapi schema tests penuh, source freshness, dan unit test untuk logika bisnis kritis.

### Aturan DQ Standard di Warehouse
- **Full Schema Tests:**
  - Setiap model Staging/Silver & Mart/Gold wajib memiliki `unique` + `not_null` pada grain key.
  - Kolom status/kategori/mata uang wajib memiliki test `accepted_values`.
  - Foreign key antara `fact_*` dan `dim_*` wajib memiliki test `relationships` (referential integrity).
- **Source Freshness:** definisikan ambang `warn_after` dan `error_after` pada seluruh source raw (`dbt source freshness` / sensor freshness) untuk mendeteksi sumber yang berhenti mengirim data.
- **Singular & Unit Tests Logika Kritis:** tulis unit test deterministik (mis. `dbt unit tests` atau fixture SQL/pytest) untuk rumus bisnis kritis (net revenue, pajak, diskon, status refund, deduplikasi SCD) serta singular test untuk aturan integritas (mis. `total_amount >= 0`, `valid_from < valid_to`).

<!-- checklist -->
- [ ] Seluruh model inti memiliki schema tests lengkap (`unique`, `not_null`, `accepted_values`, dan `relationships` untuk FK utama).
- [ ] Source freshness (`warn_after`/`error_after`) aktif pada sumber raw utama dan rumus bisnis kritis terlindungi unit/singular tests.

<!-- target: serving -->
## Disiplin Data Quality: Standard (Serving)

Rekonsiliasi metrik kunci antara Mart DWH dan Serving dilakukan otomatis sebelum ekspos ke konsumen.

### Aturan DQ Standard di Serving
- **Rekonsiliasi Count & Sum Metrik Kunci:** sebelum melakukan atomic swap (atau tepat setelah incremental merge), bandingkan antara Mart DWH dan staging Serving:
  - Total jumlah baris (*row count*).
  - Total agregat minimal 1–2 metrik numerik kunci (mis. `SUM(gross_amount)`, `SUM(net_amount)`, atau `COUNT(DISTINCT entity_id)`).
- **Toleransi Eksplisit:** untuk metrik hitung/finansial bulat gunakan toleransi `0`; bila gagal rekonsiliasi, batalkan swap, pertahankan tabel produksi sebelumnya, dan catat selisihnya di log.
- **Freshness & Non-Empty Check:** verifikasi `_synced_at` terbarui dan tabel aktif tidak pernah turun drastis (mis. drop `> 50%` tanpa alasan backfill/retention) tanpa gagal gate.

<!-- checklist -->
- [ ] Push Serving menjalankan rekonsiliasi otomatis `row_count` dan `SUM` metrik kunci antara Mart DWH dan tabel staging Serving sebelum swap.
- [ ] Kegagalan rekonsiliasi langsung membatalkan swap dan melaporkan selisih angka secara terstruktur ke alert.

<!-- target: orchestration -->
## Disiplin Data Quality: Standard (Orchestration)

Orchestrator mengoordinasikan freshness check di hulu, test pasca-transformasi, dan rekonsiliasi Serving sebagai rantai Quality Gate.

### Aturan DQ Standard di Orchestration
- **Multi-Stage Quality Gate:**
  1. `source_freshness` sebelum/bersamaan transformasi (warning/block sesuai severity).
  2. `warehouse_tests` (schema + singular tests) sebagai circuit breaker keras sebelum `push_serving`.
  3. `serving_reconciliation` sebagai syarat mutlak sebelum swap/notifikasi sukses.
- **Pemisahan Severity:** bedakan test `severity: error` (memblokir downstream) vs `severity: warn` (tetap jalan namun mengirim warning ke kanal monitoring).

<!-- checklist -->
- [ ] Pipeline menjalankan source freshness check, blocking warehouse quality gate, dan serving reconciliation check secara berurutan.
- [ ] Test dengan `severity: error` selalu memblokir downstream sementara `severity: warn` tetap tercatat ke kanal monitoring.

<!-- target: git -->
## Disiplin Data Quality: Standard (Git & CI)

PR CI bertindak sebagai gerbang pertama mencegah regresi logika dan hilangnya cakupan test.

### Aturan DQ Standard di CI
- **Wajib Lulus Unit & Schema Validation di PR:** CI menjalankan `pytest` (unit test extractor/loader + validasi skema), SQL linter, parse/compile transformasi, serta unit test logika bisnis Warehouse.
- **Test Coverage Guard pada PR:** setiap PR yang menambah atau mengubah model Staging/Mart wajib menyertakan/memperbarui file YAML schema tests (`unique`, `not_null`, `accepted_values`/`relationships`) — dilarang melemahkan atau menghapus test eksisting untuk membuat CI hijau.

<!-- checklist -->
- [ ] PR CI menjalankan unit test extractor/loader, lint SQL/Python, compile transformasi, dan unit test logika bisnis Warehouse.
- [ ] Setiap model baru atau yang diubah wajib memiliki definisi schema test lengkap dan tidak menghapus/melemahkan assertion yang sudah ada.
