---
id: warehouse/transform/sqlmesh
domain: warehouse
group: transform
title: SQLMesh
description: Framework transformasi SQL berbasis Virtual Data Environments, state-aware incremental intervals, audits, dan CI/CD plan-apply
order: 61
provides:
  - transform:sql-pushdown
---

<!-- target: warehouse -->

## Tool Transformasi: SQLMesh

Manfaatkan kekuatan **Virtual Data Environments**, pelacakan interval incremental otomatis, dan SQL parsing statis bawaan SQLMesh (via SQLGlot) secara disiplin.

1. **Definisi Model & Deklarasi `MODEL (...)`:**
   - Setiap file SQL model wajib memulai dengan blok `MODEL (...)` eksplisit yang mencantumkan `name`, `kind`, `grain` (atau `columns`), `owner`, dan `cron` / jadwal yang konsisten dengan orchestrator.
   - Pilih `kind` tepat guna:
     - `INCREMENTAL_BY_TIME_RANGE (time_column ..., lookback ...)` untuk tabel fakta/event berbasis waktu; gunakan macro interval resmi `@start_ds` / `@end_ds` (atau `@start_dt` / `@end_dt`) pada klausa `WHERE`, **dilarang** memakai `CURRENT_DATE`/`NOW()` mentah.
     - `INCREMENTAL_BY_UNIQUE_KEY` untuk entitas ber-update non-append-only.
     - `SCD_TYPE_2_BY_TIME` atau `SCD_TYPE_2_BY_COLUMN` bila mengelola dimensi historis langsung lewat SQLMesh.
     - `VIEW` / `EMBEDDED` untuk staging ringan dan `FULL` untuk tabel mart kecil.
   - Cantumkan tipe kolom eksplisit (atau biarkan SQLGlot memverifikasi tipe tanpa `SELECT *` liar) agar perubahan skema terdeteksi saat `sqlmesh plan`.

2. **Audits & Unit Tests Wajib:**
   - Pasang built-in **audits** di header `MODEL (...)`: minimal `not_null`, `unique_values` (pada grain/key), dan `accepted_values` untuk kolom status/kategori; tambahkan custom audit SQL di `audits/` untuk invariant bisnis/finansial.
   - Pisahkan audit blocking (default, menghentikan promosi environment bila gagal) dari audit non-blocking (`blocking false`) secara sadar.
   - Tulis **SQLMesh Unit Tests** (`tests/*.yaml`) menggunakan fixture input/output deterministik untuk seluruh logika bisnis kompleks agar dapat dieksekusi instan di DuckDB lokal tanpa koneksi DWH produksi.

3. **Alur Virtual Environment & Backfill:**
   - Seluruh pengembangan dan pengujian perubahan model wajib dilakukan di environment terisolasi (`sqlmesh plan dev_<user>`), memverifikasi daftar *breaking vs non-breaking changes* dan estimasi rentang backfill sebelum promosi.
   - Dilarang menjalankan `sqlmesh plan prod` atau backfill historis masif secara sepihak tanpa verifikasi dampak biaya dan tabel downstream.

<!-- checklist -->
- [ ] Setiap model mendeklarasikan blok `MODEL (...)` lengkap (`name`, `kind`, `grain`, `cron`, `audits`) dengan filter interval `@start_ds`/`@end_ds` (bebas `NOW()`)
- [ ] Model incremental berbasis waktu menyertakan `lookback` untuk late-arriving data dan memanfaatkan pelacakan interval SQLMesh
- [ ] Built-in/custom audits (`not_null`, `unique_values`) dan unit tests YAML aktif untuk melindungi grain dan logika bisnis kritis
- [ ] Perubahan diuji melalui Virtual Data Environment (`sqlmesh plan dev_*`) sebelum dipromosikan ke `staging`/`prod`

<!-- target: git -->

## Disiplin Git & CI/CD untuk Proyek SQLMesh

1. **Konfigurasi Repo & State Backend:**
   - Simpan proyek SQLMesh di folder terdedikasi (`warehouse/sqlmesh/` atau `warehouse/`) dengan `config.yaml` yang mengambil kredensial melalui variabel lingkungan (`env_var`), **dilarang** commit secret ke Git.
   - Konfigurasikan **State Sync Backend** eksternal yang persisten dan ter-backup (mis. PostgreSQL state DB) untuk environment `staging`/`prod` — dilarang memakai SQLite lokal untuk state produksi.
   - Abaikan direktori cache/artefak lokal (`.cache/`, `logs/`, local `.db`/`.duckdb`) di `.gitignore` dan pin versi `sqlmesh` + engine adapter di lockfile Python.

2. **CI Workflow & Agent Gating:**
   - Jalankan di CI setiap PR: `sqlmesh test` (seluruh unit test), `sqlmesh lint` / `sqlfluff`, serta `sqlmesh plan <pr_env> --no-prompts --skip-tests` (jika ephemeral CI aktif) untuk mendeteksi breaking change dan menampilkan ringkasan diff plan pada PR.
   - Pastikan cleanup otomatis virtual environment PR (`sqlmesh invalidate <pr_env>` + `sqlmesh janitor`) berjalan saat PR ditutup/di-merge.
   - **Aturan Gating Coding Agent:** dilarang menjalankan `sqlmesh plan prod --auto-apply`, `sqlmesh run prod`, atau `sqlmesh janitor` di produksi tanpa izin eksplisit user.

<!-- checklist -->
- [ ] Versi `sqlmesh` di-pin di lockfile, kredensial hanya via env var, dan state backend produksi menggunakan DB persisten (bukan file lokal)
- [ ] CI PR menjalankan `sqlmesh test` serta verifikasi kompilasi/plan untuk mendeteksi perubahan skema breaking sebelum merge
- [ ] Coding agent tidak pernah menjalankan `sqlmesh plan prod --auto-apply` atau `sqlmesh run prod` tanpa izin eksplisit user
