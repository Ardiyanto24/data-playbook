---
id: warehouse/transform/dbt
domain: warehouse
group: transform
title: dbt (Core / Cloud)
description: Framework transformasi SQL modular dbt dengan ref/source lineage, incremental safety, schema YAML & tests, serta disiplin CI/CD Git
order: 60
provides:
  - transform:sql-pushdown
---

<!-- target: warehouse -->

## Tool Transformasi: dbt (Core / Cloud)

Seluruh transformasi SQL berbasis dbt wajib mematuhi standar modularity, lineage, incremental safety, dan testing berikut:

1. **Lineage & Referensi (`source()` & `ref()`):**
   - **Dilarang keras** menuliskan nama schema/tabel fisik secara hardcode di dalam query model (mis. `FROM raw.orders` atau `FROM mart.dim_customers`). Wajib gunakan `{{ source('src_name', 'table_name') }}` di lapisan pertama (`staging`/`bronze`) dan `{{ ref('model_name') }}` untuk seluruh relasi antar-model.
   - Setiap sumber eksternal dideklarasikan di `_<source>__sources.yml` lengkap dengan konfigurasi **`freshness`** (`warn_after`, `error_after`) serta `loaded_at_field` (`_ingested_at`).
   - Dilarang menaruh kode DDL/DML imperatif acak di `pre-hook`/`post-hook` jika fungsionalitas tersebut sudah disediakan oleh materialisasi bawaan dbt.

2. **Incremental Safety & Schema Contract:**
   - Setiap model `materialized='incremental'` wajib mendefinisikan secara eksplisit:
     - `unique_key` (tunggal atau komposit) atau `incremental_strategy` sesuai engine (`merge`, `delete+insert`, `insert_overwrite`).
     - `on_schema_change='fail'` (untuk mart berkontrak ketat) atau `'append_new_columns'` (hanya bila skema diizinkan berkembang); hindari membiarkan default `'ignore'` yang menyembunyikan perubahan kolom diam-diam.
     - Blok `{% if is_incremental() %}` yang menyertakan **lookback window** dan filter partisi target agar aman terhadap *late-arriving data*.
   - Gunakan `dbt_utils.generate_surrogate_key([...])` (atau macro hash deterministik internal) untuk surrogate key; dilarang membuat surrogate key pakai `ROW_NUMBER()` non-deterministik.
   - Pada model Mart/Gold yang dikonsumsi eksternal, pertimbangkan `contract: { enforced: true }` dengan daftar kolom dan tipe data eksplisit di file YAML model.

3. **Testing, Dokumentasi & Macro Hygiene:**
   - Setiap model wajib punya entri di file YAML (`_<layer>__models.yml`) yang berisi minimal `description` (mencantumkan grain), serta uji `unique` dan `not_null` pada primary/surrogate key.
   - Tambahkan `relationships` test untuk FK kritis, `accepted_values` untuk kolom status/kategori, serta **dbt unit tests** (fixture input/output statis) untuk logika perhitungan finansial/diskon/SCD yang rumit.
   - Jaga Jinja tetap sederhana: jika blok Jinja berulang di >= 2 model, pindahkan ke `macros/`; hindari loop Jinja rumit yang menghasilkan ribuan baris SQL sulit di-debug.
   - Jalankan `dbt build` (bukan `dbt run` saja) dalam eksekusi produksi agar model downstream otomatis berhenti bila test upstream gagal.

<!-- checklist -->
- [ ] Seluruh referensi tabel menggunakan `{{ source() }}` dan `{{ ref() }}` tanpa hardcoded schema/table name di file SQL model
- [ ] Setiap model `incremental` menetapkan `unique_key` / `incremental_strategy`, `on_schema_change` eksplisit, dan blok `is_incremental()` dengan lookback window
- [ ] Setiap model memiliki dokumentasi grain di YAML, test `unique`/`not_null` pada primary key, dan `freshness` pada deklarasi sources
- [ ] Pipeline produksi menjalankan `dbt build` (atau `dbt run` diikuti gate test terikat) sehingga kegagalan uji memblokir model downstream

<!-- target: git -->

## Disiplin Git & CI/CD untuk Proyek dbt

1. **Struktur Repo & Hygiene File:**
   - Simpan proyek dbt dalam folder terdedikasi (`warehouse/dbt/` atau `warehouse/`) dengan `dbt_project.yml`, `packages.yml`, `package-lock.yml`, dan `profiles.yml.example` (kredensial nyata dibaca via `env_var(...)`, **dilarang** commit password/key di `profiles.yml`).
   - Pastikan `.gitignore` mengecualikan `target/`, `dbt_packages/`, `logs/`, dan file `profiles.yml` lokal berisi kredensial.
   - Pin versi paket di `packages.yml` (dan commit `package-lock.yml`) serta versi `dbt-core` + adapter di `pyproject.toml`/`requirements.lock` agar build 100% deterministik.

2. **Gate CI & Proteksi Produksi:**
   - Setiap Pull Request yang menyentuh `warehouse/` wajib menjalankan di CI:
     1. Lint SQL dengan **SQLFluff** (`sqlfluff lint` dengan templater `dbt` atau `jinja`).
     2. `dbt parse` / `dbt compile` untuk memastikan tidak ada broken `ref()`, syntax Jinja rusak, atau cycle DAG.
     3. Eksekusi `dbt build --select state:modified+` (bila Slim CI aktif) atau unit test lokal.
   - **Aturan Gating Coding Agent:** dilarang menjalankan `dbt run --target prod`, `dbt build --target prod`, atau `dbt run --full-refresh` terhadap environment produksi tanpa izin eksplisit user.

<!-- checklist -->
- [ ] `target/`, `dbt_packages/`, `logs/`, dan `profiles.yml` berkredensial masuk `.gitignore`, sementara `package-lock.yml` dan versi `dbt-core`/adapter di-pin
- [ ] CI PR menjalankan validasi lint SQL (`sqlfluff`) dan `dbt parse`/`dbt compile` secara otomatis pada setiap perubahan folder warehouse
- [ ] Coding agent tidak pernah mengeksekusi perintah `dbt` ber-target produksi atau `--full-refresh` produksi tanpa persetujuan eksplisit user
