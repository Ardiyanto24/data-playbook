---
id: consumption/isolation/per-consumer-role
domain: consumption
group: isolation
title: Isolasi Akses Per-Consumer Role
description: Pemisahan kredensial, hak SELECT, statement_timeout, dan batas koneksi per kelas konsumen (app_reader, bi_reader, analyst_reader) sesuai prinsip least-privilege.
order: 20
conflicts:
  - consumption/isolation/tenant-rls-isolated
---

## Model Isolasi Akses: Per-Consumer Role

Setiap kategori konsumen (Aplikasi/Data API, BI Tool, dan Ad-Hoc Analyst) mendapatkan database role/user, kredensial, hak akses objek, dan guardrail resource masing-masing sehingga satu konsumen yang bermasalah tidak dapat menjatuhkan konsumen lain.

### Aturan Wajib (Do)

1. **Matriks Role Terpisah Minimal:** Definisikan minimal role terpisah per konsumen sesuai yang aktif di proyek:
   - `app_reader` (atau `api_reader`): khusus backend aplikasi / Data API; timeout paling ketat (`5s`–`15s`), izin `SELECT` hanya pada view kontrak aplikasi.
   - `bi_reader`: khusus BI Tools (Metabase/Superset/Looker/Power BI); timeout sedang (`20s`–`30s`), `CONNECTION LIMIT` terukur, izin `SELECT` pada view `serving.*`/`bi.*`.
   - `analyst_reader`: khusus query ad-hoc/eksplorasi; timeout (`30s`–`60s`), `CONNECTION LIMIT` sangat ketat (mis. `3`–`5`), `work_mem` dibatasi, hanya pada view yang bebas PII mentah.
2. **Default Read-Only & Least-Privilege Object Grants:**
   - Atur `ALTER ROLE <role> SET default_transaction_read_only = on;` pada seluruh role konsumen (PostgreSQL) atau `readonly = 1` (ClickHouse).
   - Berikan `GRANT SELECT` secara granular hanya pada view yang relevan dengan kebutuhan konsumen tersebut — jangan gunakan `GRANT ALL` atau berbagi satu user `readonly` generik untuk semua sistem.
3. **Rotasi & Audit Kredensial Independen:** Setiap role konsumen memakai password/secret terpisah di Secret Manager / `.env.prod` sehingga bila kredensial satu tool (mis. BI atau akun analis) bocor atau dirotasi, layanan produksi (Data API/App) tidak ikut terganggu.
4. **Identifikasi Aplikasi di Koneksi:** Sertakan `application_name` unik pada connection string tiap konsumen (mis. `application_name=data_api_prod`, `application_name=metabase_bi`) agar mudah ditelusuri di `pg_stat_activity` dan `pg_stat_statements`.

### Larangan Keras (Don't)

- **Dilarang berbagi 1 username/password DB yang sama** antara backend App/API, BI Tools, dan analis manusia.
- **Dilarang memakai role `serving_writer` atau owner tabel** untuk koneksi baca konsumen.
- **Dilarang memberikan akses lintas-schema** (`raw`, `staging`, `public`, `serving_internal`) kepada role konsumen mana pun.

### Contoh Konfigurasi Role Terisolasi (PostgreSQL)

```sql
CREATE ROLE app_reader NOINHERIT LOGIN PASSWORD '<from-secret-manager>' CONNECTION LIMIT 20;
ALTER ROLE app_reader SET default_transaction_read_only = on;
ALTER ROLE app_reader SET statement_timeout = '10s';
ALTER ROLE app_reader SET idle_in_transaction_session_timeout = '15s';

CREATE ROLE bi_reader NOINHERIT LOGIN PASSWORD '<from-secret-manager>' CONNECTION LIMIT 10;
ALTER ROLE bi_reader SET default_transaction_read_only = on;
ALTER ROLE bi_reader SET statement_timeout = '25s';
ALTER ROLE bi_reader SET idle_in_transaction_session_timeout = '30s';
```

<!-- checklist -->
- [ ] Setiap kelas konsumen (`app_reader`, `bi_reader`, `analyst_reader`) memiliki role DB, kredensial, `statement_timeout`, dan `CONNECTION LIMIT` terpisah.
- [ ] Seluruh role konsumen dikunci `default_transaction_read_only = on` (atau `readonly = 1`) dan hanya diberi `GRANT SELECT` pada view kontrak yang sesuai.
- [ ] Setiap koneksi konsumen menyertakan `application_name` unik agar beban query dapat diaudit per konsumen di `pg_stat_activity`.
