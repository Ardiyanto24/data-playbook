---
id: git/data-ci/ci-static-unit
domain: git
group: data-ci
title: "Data CI Mode: Static Analysis & Local Unit Tests"
description: "Pipeline CI cepat dan hemat biaya tanpa koneksi ke DWH cloud/staging: menjalankan lint Python/SQL, parse/compile transformasi, DAG integrity, dan unit test lokal/DuckDB."
order: 40
conflicts:
  - git/data-ci/ci-ephemeral-slim
---

## Strategi Data CI di PR: Static Analysis & Local Unit Tests

Seluruh validasi Pull Request berjalan 100% di runner CI secara terisolasi dan deterministik tanpa menyentuh DWH produksi maupun cloud warehouse berbayar.

### Tahapan Wajib Job Data CI Lokal
1. **Python & Code Hygiene (`ingestion/`, `serving/`, `orchestration/`, `consumption/`):**
   - Lint & format check (`ruff check`, `ruff format --check`).
   - Static type check (`mypy` / `pyright`).
   - Unit test (`pytest`) menggunakan fixture sintetis lokal (mock HTTP dengan `respx`/`responses`, DB lokal/DuckDB/Postgres service container pada GitHub Actions).
2. **SQL & Transformasi Statis (`warehouse/`):**
   - SQL lint (`sqlfluff lint`) dengan dialect sesuai engine DWH target.
   - Parse & compile penuh (`dbt parse` / `dbt compile --target ci_static` atau `sqlmesh`) untuk memastikan seluruh macro, `ref()`, `source()`, dan konfigurasi YAML valid tanpa error referensi.
   - Unit test logika bisnis kritis menggunakan runner lokal (mis. DuckDB/Postgres service container atau `dbt unit test` offline pada fixture kecil).
3. **Orchestration & Contracts:**
   - DAG/Asset/Flow integrity & parse-time test offline.
   - Validasi YAML/JSON Schema/OpenAPI.
4. **Security & Anti-Data Guard:**
   - Secret scan (`gitleaks`) + cek batas ukuran file & ekstensi data terlarang.

### Batas & Kompensasi
Karena CI tidak menguji query terhadap volume penuh DWH nyata, perubahan besar pada query engine-specific (partisi ClickHouse, clustering BigQuery, DDL Postgres besar) wajib diverifikasi singkat di schema `dev_<user>` / `staging` sebelum promosi produksi.

<!-- checklist -->
- [ ] PR CI menjalankan lint Python/SQL, typecheck, `pytest` dengan fixture sintetis, parse/compile transformasi, dan DAG integrity test tanpa menyentuh DWH produksi.
- [ ] Workflow CI menyertakan secret scanning serta pemeriksaan file data mentah terlarang pada setiap PR.
- [ ] Perubahan spesifik dialek/partisi DWH diverifikasi pada schema `dev_<user>` atau `staging` sebelum rilis produksi.
