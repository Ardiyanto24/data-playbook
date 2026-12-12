---
id: git/_core
domain: git
group: _core
title: Standar Inti Git & CI/CD Data Engineering
description: Struktur monorepo DE, anti-data-in-Git, Conventional Commits bottom-up, CI path-based, dan aturan gating eksplisit AI coding agent.
order: 0
---

## Standar Inti Git & CI/CD Data Engineering

Aturan wajib pengelolaan repositori, riwayat commit, pipeline CI, dan batasan tindakan AI coding agent untuk seluruh proyek Data Engineering.

### 1. Struktur Monorepo DE
Pisahkan direktori secara tegas mengikuti domain aktif proyek (hanya buat folder untuk domain yang memang dipakai):

```text
.
├── ingestion/        # Extractor, schema validator, & loader ke raw/landing
├── warehouse/        # Proyek dbt / SQLMesh / skrip transformasi DWH
├── serving/          # Migrasi DDL Serving, pusher DWH -> Serving, rekonsiliasi
├── consumption/      # View BI, semantic layer, atau backend Data API (atau api/)
├── orchestration/    # Definisi DAG, Dagster assets, Kestra flows, jadwal cron
├── contracts/        # Kontrak skema YAML / JSON Schema / OpenAPI
├── ops/              # docker-compose, skrip backup/restore, IaC, monitoring
└── docs/
    ├── spec/         # Dokumen spesifikasi bisnis/proyek (*_SPEC.md)
    └── guide/        # Panduan teknis terkompilasi (*_GUIDE.md)
```

### 2. Anti-Data-in-Git & `.gitignore` Ketat
- **Dilarang Keras Commit Data Produksi atau File Biner Besar:** `.csv`, `.tsv`, `.parquet`, `.xlsx`, `.duckdb`, `.sqlite`, `.db`, dump `.sql`/`.dump`, file arsip `.tar.gz`/`.zip`, `.env`, private key (`.pem`, `.key`), dan Service Account JSON (`*-key.json`).
- **Pengecualian Terkontrol:** hanya **seed referensi kecil** (`warehouse/seeds/*.csv` < 1 MB, non-sensitif) dan **fixture uji sintetis kecil** (`tests/fixtures/*`, 100% dummy bebas PII) yang diizinkan masuk Git.
- Pasang pola blokir di `.gitignore` sejak commit pertama dan aktifkan secret-scanning (`gitleaks` / `trufflehog`) di CI.

### 3. Gaya Commit: Conventional Commits & Bottom-Up
- Gunakan **Conventional Commits** dengan scope domain/unit yang jelas:
  `<type>(<scope>): <ringkasan imperatif>`
  Contoh:
  - `feat(ingestion): tambah extractor incremental orders dengan watermark cursor`
  - `feat(warehouse): tambah model stg_orders dan fct_orders beserta schema tests`
  - `feat(serving): tambah atomic swap loader untuk order_summary`
  - `fix(orchestration): perbaiki execution_timeout pada dag daily_core`
  - `chore(ops): tambah batas mem_limit container worker di docker-compose.prod.yml`
- **Urutan Commit Bottom-Up (Atomik):** pisahkan commit mengikuti lapisan arsitektur (`contracts -> ingestion -> warehouse -> serving -> consumption -> orchestration -> ops`) — dilarang mencampur seluruh domain dalam 1 mega-commit yang sulit di-review atau di-revert.

### 4. Path-Based CI Pipeline
- Konfigurasikan workflow CI berbasis path (`paths:` filter) agar PR hanya menjalankan job yang relevan namun tetap menyeluruh:
  - `ingestion/**`, `serving/**`, `consumption/**` (Python/Go/TS): formatter, linter (`ruff` / `eslint`), typecheck (`mypy` / `pyright` / `tsc`), dan unit tests (`pytest` / `vitest`).
  - `warehouse/**`: SQL linter (`sqlfluff`), parse/compile transformasi (`dbt parse` / `sqlmesh`), dan test sesuai mode Data CI.
  - `orchestration/**`: DAG/Asset/Flow parse & integrity test offline.
  - `contracts/**`: validasi JSON Schema/YAML dan breaking-change check bila aktif.
  - Seluruh PR: secret scan (`gitleaks`) dan pengecekan file data terlarang.

### 5. Aturan Gating AI Coding Agent (Wajib Patuh)
- **Diizinkan Otonom (Lokal):** `git init`, membuat/berpindah branch lokal, `git status`/`diff`/`log`, `git add`, dan commit lokal atomik setelah test/lint lulus.
- **WAJIB Izin Eksplisit User Sebelum Eksekusi:**
  1. Membuat repositori remote baru atau mengubah konfigurasi remote (`git remote add/set-url`).
  2. `git push` pertama kali ke branch baru, `git push` ke `main`/`staging`, atau segala bentuk `--force` / `--force-with-lease`.
  3. Melakukan merge PR (terutama yang memuat perubahan skema breaking).
  4. Membuat/push tag rilis produksi atau memicu deploy ke produksi.
  5. Mengubah secrets/variabel environment produksi.
  6. Menjalankan `--full-refresh`, backfill rentang panjang ke produksi, atau perintah destruktif DWH/Serving (`DROP`, `TRUNCATE`, `DELETE` massal, `terraform destroy`).

<!-- checklist -->
- [ ] Struktur folder monorepo mengikuti domain aktif dan `.gitignore` memblokir seluruh file data mentah, database lokal, `.env`, serta key JSON.
- [ ] Riwayat commit menggunakan Conventional Commits yang atomik dan terpisah per lapisan (bottom-up).
- [ ] Workflow CI path-based mencakup lint Python/SQL, compile transformasi, DAG integrity test, serta secret scanning.
- [ ] AI coding agent meminta izin eksplisit user sebelum push remote, merge/deploy produksi, ubah secret, `--full-refresh`/backfill besar, atau operasi destruktif DB.
