---
id: git/data-ci/ci-ephemeral-slim
domain: git
group: data-ci
title: "Data CI Mode: Ephemeral Schema & Slim CI"
description: Validasi PR menggunakan Slim CI (state:modified+) pada schema sementara pr_<num> di DWH Staging dengan kredensial terisolasi dan pembersihan otomatis saat PR ditutup.
order: 41
conflicts:
  - git/data-ci/ci-static-unit
---

## Strategi Data CI di PR: Ephemeral Schema & Slim CI

Selain seluruh pemeriksaan statis (lint Python/SQL, unit test, DAG integrity, secret scan), setiap PR yang menyentuh `warehouse/` atau `serving/` diuji secara nyata terhadap DWH Staging menggunakan **Slim CI** pada schema terisolasi sementara (`pr_<pr_number>`).

### Alur Wajib Slim CI & Ephemeral Schema
1. **Static Gate Dulu (Fail-Fast):** jalankan `ruff`, `sqlfluff`, `pytest`, dan `dbt parse` terlebih dahulu sebelum menyentuh DWH Staging agar error sintaks tidak membuang biaya komputasi cloud.
2. **Schema Terisolasi per PR:** arahkan target schema build CI ke `pr_<PR_NUMBER>` (bukan schema `staging` bersama dan **dilarang keras** ke `prod`) dengan akun service `ci_staging_runner` yang hanya punya hak baca ke `staging`/`prod_readonly` dan hak tulis eksklusif pada prefix `pr_*`.
3. **Eksekusi Slim (`state:modified+` + `--defer`):**
   - Unduh artefak `manifest.json` produksi/staging terakhir dari Object Storage/CI cache.
   - Jalankan hanya model yang berubah beserta downstream langsungnya:
     ```bash
     dbt build --select state:modified+ --defer --state ./prod_manifest --target ci_pr
     ```
   - Pada model incremental besar, batasi jendela data di target `ci_pr` (mis. `3–7 hari terakhir`) agar CI cepat (`< 5–10 menit`) dan hemat biaya query.
4. **Auto-Cleanup Wajib (PR Closed/Merged):** sediakan workflow terpisah pada event `pull_request: types: [closed]` untuk otomatis menjalankan `DROP SCHEMA IF EXISTS pr_<PR_NUMBER> CASCADE` (plus cron cleanup mingguan untuk schema `pr_*` yatim piatu berusia `> 7 hari`).
5. **Concurrency Cancel-in-Progress:** aktifkan `concurrency: { group: ci-pr-${{ github.event.pull_request.number }}, cancel-in-progress: true }` agar push beruntun tidak menumpuk build paralel pada schema PR yang sama.

<!-- checklist -->
- [ ] Slim CI berjalan menggunakan `state:modified+ --defer` ke schema sementara `pr_<num>` di DWH Staging dengan service account khusus tanpa hak tulis ke produksi.
- [ ] Model incremental membatasi jendela data pada target `ci_pr` agar durasi dan biaya query CI tetap terkendali.
- [ ] Workflow auto-cleanup otomatis menghapus schema `pr_<num>` saat PR ditutup/di-merge disertai jadwal pembersihan schema yatim piatu.
