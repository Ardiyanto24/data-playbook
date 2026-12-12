---
id: consumption/targets/adhoc-analyst
domain: consumption
group: targets
title: Ad-Hoc Analyst & Data Science Consumer
description: Standar akses eksplorasi analis/data scientist dengan isolasi ketat (analyst_reader), guardrail memori/timeout/biaya, larangan akses PII mentah, dan alur promosi query berulang ke mart DWH.
order: 33
---

## Target Konsumen: Ad-Hoc Analyst & Data Science

Analis data dan Data Scientist memerlukan keleluasaan eksplorasi SQL atau notebook (Jupyter/DBeaver/DataGrip/Hex), namun query ad-hoc adalah sumber paling umum lonjakan CPU/RAM, lock panjang, dan kebocoran biaya. Akses mereka wajib diisolasi penuh dari jalur produksi App/BI.

### Aturan Wajib (Do)

1. **Role & Quota Eksklusif `analyst_reader`:**
   - Wajib menggunakan role khusus `analyst_reader` (atau individual named user yang mewarisi role `analyst_reader` untuk audit trail) dengan atribut `default_transaction_read_only = on`.
   - Pasang guardrail keras: `statement_timeout` (mis. `30s`–`60s`), `idle_in_transaction_session_timeout = '30s'`, `CONNECTION LIMIT` rendah, `work_mem` terbatas (PostgreSQL), `max_memory_usage` (ClickHouse), atau `maximum_bytes_billed` / Virtual Warehouse terpisah (Cloud DWH).
2. **Arahkan Beban Eksplorasi Berat ke Read Replica / DWH Terisolasi:** Jangan biarkan notebook Python menarik jutaan baris berulang kali dari Primary Serving DB yang melayani Web App/Data API produksi. Jika volume eksplorasi tinggi, arahkan `analyst_reader` ke DWH analitik (BigQuery/ClickHouse/DuckDB di atas Parquet) atau read-replica Serving tersendiri.
3. **Bebas PII Mentah & Audit Query Log:** `analyst_reader` hanya dapat membaca view/mart yang sudah bebas PII mentah (sudah di-mask/hash sesuai kebijakan PII proyek). Aktifkan pencatatan query log beserta identitas user (`application_name` / DB user) untuk audit keamanan dan optimasi query berat.
4. **Aturan Promosi Query Berulang ke Mart DWH:** Jika sebuah query ad-hoc mulai dijalankan berulang secara rutin (mingguan/harian) untuk laporan bisnis atau fitur ML, **wajib dipromosikan** menjadi model mart DWH teruji di Git (dengan dokumentasi & test) — bukan dibiarkan selamanya di notebook lokal atau SQL tersimpan pribadi.
5. **Larangan Simpan Data Ekstrak Lokal Sembarangan:** Ekspor hasil eksplorasi ke CSV/Parquet lokal dibatasi hanya untuk sampel agregasi non-PII dan **dilarang keras di-commit ke repositori Git**.

### Larangan Keras (Don't)

- **Dilarang menjalankan `CREATE TEMP TABLE` masif atau `SELECT *` jutaan baris tanpa filter partisi** pada Serving DB produksi yang melayani App/API.
- **Dilarang membiarkan transaksi `BEGIN` idle terbuka di SQL client** (DBeaver/pgAdmin) yang menahan `autovacuum` dan memblokir DDL swap Serving.
- **Dilarang berbagi satu akun `analyst_reader` tanpa atribusi** jika regulasi/audit tim mensyaratkan jejak per individu.

<!-- checklist -->
- [ ] Analis/Data Scientist menggunakan role `analyst_reader` read-only dengan batas ketat `statement_timeout`, `idle_in_transaction_session_timeout`, `CONNECTION LIMIT`, dan guardrail memori/biaya.
- [ ] Akses analis dibatasi pada dataset/view bebas PII mentah dan diarahkan ke DWH/replica agar tidak mengganggu latensi Serving DB produksi.
- [ ] Query ad-hoc yang dipakai berulang memiliki alur promosi jelas menjadi model mart DWH di Git, dan hasil ekstrak data tidak pernah di-commit ke Git.
