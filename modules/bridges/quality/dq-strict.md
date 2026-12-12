---
id: bridges/quality/dq-strict
domain: bridge
group: quality
title: Data Quality Strict (Finansial & Enterprise)
description: "Disiplin kualitas data ketat: seluruh aturan dq-standard ditambah anomaly/volume drift detection, rekonsiliasi end-to-end toleransi nol finansial, dan regression check di CI."
order: 12
conflicts:
  - bridges/quality/dq-light
  - bridges/quality/dq-standard
---

<!-- target: ingestion -->
## Disiplin Data Quality: Strict (Ingestion)

Setiap batch masuk diaudit penuh terhadap integritas sumber, kelengkapan payload, dan deteksi anomali volume sejak gerbang pertama.

### Aturan DQ Strict di Ingestion
- **Validasi Skema + Kontrol Integritas Sumber:** terapkan seluruh aturan `dq-standard` (Pydantic/Pandera/JSON Schema) ditambah pengambilan *control totals* dari sumber (mis. jumlah record & total nominal per window dari OLTP/API summary endpoint) untuk disimpan di tabel audit `ingestion_batch_audit`.
- **Zero Silent Data Loss:** setiap record yang gagal validasi wajib langsung memicu kegagalan batch (`fail-all`) untuk data finansial/transaksi inti, atau masuk DLQ dengan ambang gagal sangat ketat (`> 0.1%` atau `> 0` pada field moneter).
- **Anomaly Volume Check:** bandingkan volume baris batch terhadap baseline historis (moving window 7–14 hari pada jam/hari yang sama) dan beri alert bila lonjakan/penurunan ekstrem terdeteksi.

<!-- checklist -->
- [ ] Setiap batch Ingestion merekam control totals (`source_row_count`, `source_amount_sum`) ke tabel audit untuk rekonsiliasi hilir.
- [ ] Validasi ketat menolak anomali skema/moneter dan memantau volume drift terhadap baseline historis.

<!-- target: warehouse -->
## Disiplin Data Quality: Strict (Warehouse)

Seluruh lapisan DWH menerapkan pengujian skema menyeluruh, deteksi anomali distribusi (Elementary / Soda / Great Expectations), dan rekonsiliasi finansial toleransi nol.

### Aturan DQ Strict di Warehouse
- **Semua Aturan `dq-standard` + Anomaly Detection:** pasang pemantauan *volume anomaly*, *freshness anomaly*, *null-rate spike*, dan *dimension distribution drift* (menggunakan Elementary, Soda Core, atau Great Expectations) pada tabel inti dan Mart.
- **Rekonsiliasi Source <-> Raw <-> Mart (Zero Tolerance Finansial):** jalankan audit query otomatis yang memverifikasi kesesuaian `100%` (selisih = `0`) antara `ingestion_batch_audit`, tabel `raw`, dan Mart finansial (`SUM(gross_amount)`, `SUM(tax)`, `SUM(net_amount)`, jumlah transaksi unik).
- **Invariant & Accounting Identity Tests:** tambahkan singular test untuk persamaan akuntansi (mis. `gross - discount + tax = net`, saldo akhir hari T-1 = saldo awal hari T, tidak ada overlap rentang tanggal SCD Type 2).
- **Audit Log Hasil DQ:** simpan histori hasil setiap test run (pass/fail, jumlah baris gagal, timestamp) ke tabel metadata audit untuk kebutuhan kepatuhan.

<!-- checklist -->
- [ ] Anomaly detection (volume, freshness, null-rate drift) aktif di samping full schema tests dan unit tests logika bisnis.
- [ ] Rekonsiliasi Source <-> Raw <-> Mart dan persamaan akuntansi berjalan otomatis dengan toleransi 0 untuk data finansial serta menyimpan histori hasil audit.

<!-- target: serving -->
## Disiplin Data Quality: Strict (Serving)

Serving Store dijamin identik secara numerik dengan Mart DWH sebelum dapat diakses konsumen dengan audit trail permanen.

### Aturan DQ Strict di Serving
- **Rekonsiliasi End-to-End 4-Titik:** sebelum atomic swap / aktivasi partisi, verifikasi kesesuaian penuh antara Mart DWH dan staging Serving pada:
  - Total row count + row count per partisi/tenant.
  - Sum seluruh kolom moneter & metrik KPI utama (toleransi `0` untuk data finansial).
  - Checksum / hash sampel atau min/max timestamp window.
- **Auto-Hold & Instant Rollback:** bila 1 angka rekonsiliasi meleset, hentikan publikasi secara keras (*hard block*), simpan tabel staging untuk forensik, dan pertahankan versi Serving sebelumnya tetap melayani traffic.
- **Catat Sertifikat Rekonsiliasi:** tulis baris audit ke `serving_reconciliation_log` (`batch_id`, `dwh_sum`, `serving_sum`, `diff`, `status`, `verified_at_utc`) di setiap siklus push.

<!-- checklist -->
- [ ] Rekonsiliasi sebelum swap memverifikasi row count per partisi/tenant serta sum seluruh metrik finansial dengan toleransi 0.
- [ ] Hasil rekonsiliasi tercatat permanen di `serving_reconciliation_log` dan kegagalan langsung melakukan hard-block publikasi.

<!-- target: orchestration -->
## Disiplin Data Quality: Strict (Orchestration)

Setiap transisi antar-domain dijaga oleh Quality Gate dan Anomaly Gate yang terdokumentasi dengan eskalasi SLA P1.

### Aturan DQ Strict di Orchestration
- **Hard Circuit Breaker di Setiap Batas Domain:** `ingest_audit_gate -> warehouse_test_&_anomaly_gate -> e2e_reconciliation_gate -> serving_swap`. Tidak ada jalan pintas manual tanpa mencatat alasan override di audit log.
- **Alert Eskalasi P1 Otomatis:** kegagalan rekonsiliasi finansial atau anomaly kritis wajib langsung menembakkan alert tier `CRITICAL` beserta detail selisih angka dan tautan runbook investigasi.

<!-- checklist -->
- [ ] Setiap batas domain dijaga oleh blocking gate eksplisit (audit ingestion, warehouse test & anomaly, rekonsiliasi E2E sebelum swap).
- [ ] Kegagalan gate finansial atau anomali kritis langsung memicu alert `CRITICAL` berisi detail selisih dan link runbook.

<!-- target: git -->
## Disiplin Data Quality: Strict (Git & CI)

Merge ke branch utama memerlukan bukti regresi data terkendali selain uji unit dan schema statis.

### Aturan DQ Strict di CI
- **Data Diff / Regression Check Sebelum Merge:** setiap perubahan logika Mart/KPI wajib menjalankan regression check (mis. perbandingan output terhadap golden dataset / `data-diff` pada Slim CI ephemeral schema vs produksi) dan melampirkan ringkasan dampak baris/nominal pada deskripsi PR.
- **Zero Weakening Gate:** CI/review wajib menolak PR yang menurunkan severity test finansial dari `error` ke `warn`, menghapus singular test, atau melonggarkan toleransi rekonsiliasi tanpa persetujuan eksplisit Data Owner.

<!-- checklist -->
- [ ] Perubahan logika Mart/KPI wajib melewati regression/data-diff check di CI dengan ringkasan dampak pada PR.
- [ ] PR dilarang menghapus, men-skip, atau menurunkan severity uji finansial dan rekonsiliasi tanpa persetujuan eksplisit Data Owner.
