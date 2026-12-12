---
id: warehouse/_core
domain: warehouse
group: _core
title: Warehouse & Transform Core
description: Standar inti DWH dan transformasi (penamaan snake_case, UTC, anti-float uang, grain eksplisit, idempotency incremental, SQL hygiene, dan lookup table)
order: 0
---

## Standar Inti Warehouse & Transformasi

Aturan dasar berikut berlaku pada seluruh engine storage, paradigma transformasi, dan pola modeling di lapisan Warehouse:

1. **Penamaan & Tipe Data Ketat:**
   - Gunakan Bahasa Inggris **`snake_case`** di seluruh schema, tabel, view, kolom, CTE, dan file model.
   - Kolom waktu wajib disimpan dalam **UTC** dengan sufiks **`_at`** (`created_at`, `updated_at`, `ordered_at`, `settled_at`); kolom tanggal kalender memakai sufiks **`_date`** (`order_date`, `invoice_date`). Konversi ke zona waktu bisnis (mis. `Asia/Jakarta`) hanya dilakukan eksplisit pada lapisan Mart/Serving untuk tampilan atau pengelompokan tanggal bisnis.
   - Nilai uang, kurs, diskon, pajak, dan metrik finansial **dilarang** memakai `FLOAT`, `REAL`, atau `DOUBLE PRECISION`. Wajib gunakan `DECIMAL(p, s)` / `NUMERIC(p, s)` (mis. `DECIMAL(18, 2)` untuk nominal, `DECIMAL(18, 6)` untuk kurs) atau integer satuan terkecil (`BIGINT`, mis. `amount_minor_unit`) lengkap dengan kolom kode mata uang ISO 4217 (`currency_code`).
   - Kolom boolean wajib diawali **`is_`** atau **`has_`** (`is_paid`, `is_cancelled`, `has_refund`) dan sebisa mungkin `NOT NULL` dengan nilai deterministik (hindari logika 3-nilai `TRUE`/`FALSE`/`NULL` tanpa alasan eksplisit).
   - Standarisasi string kosong (`''`) dan whitespace-only menjadi `NULL` sejak lapisan bersih pertama (`staging`/`silver`) via `NULLIF(TRIM(col), '')`.
   - Pertahankan kolom audit sistem berawalan underscore (`_ingested_at`, `_source`, `_batch_id`) untuk ketertelusuran tanpa mencampurkannya dengan kolom bisnis.

2. **Grain Eksplisit & Anti-Fanout:**
   - Setiap model/tabel wajib mendefinisikan **grain** secara eksplisit (mis. "1 baris per `order_item_id`", "1 baris per `(order_date, channel_id, product_id)`") di header dokumentasi/YAML model.
   - Setiap model wajib memiliki primary key tunggal (natural key unik atau **surrogate key** deterministik dari komposit key, mis. hash stabil atas kolom grain) yang diuji `unique` dan `not_null`.
   - **Larangan Fanout Join:** sebelum melakukan `JOIN`, pastikan sisi kanan sudah diagregasi atau dideduplikasi ke grain join key-nya. Jangan pernah melakukan `JOIN` many-to-many lalu menutupinya dengan `SELECT DISTINCT` di akhir query.

3. **Idempotency, Backfill & Late-Arriving Data:**
   - Setiap model transformasi wajib **idempoten**: menjalankan ulang pipeline untuk tanggal/window yang sama tidak boleh menciptakan baris duplikat atau mengubah angka historis secara acak.
   - Model **incremental** wajib menerapkan:
     - **Lookback window** (mis. tarik ulang `H-3` sampai `H-7` hari atau sesuai keterlambatan sumber) untuk menangkap *late-arriving data* dan pembaruan status terlambat.
     - **Deduplikasi deterministik** sebelum `MERGE` / `DELETE+INSERT` menggunakan `ROW_NUMBER() OVER (PARTITION BY <business_key> ORDER BY updated_at DESC, _ingested_at DESC, _batch_id DESC) = 1` (wajib ada *tie-breaker* yang stabil, bukan urutan acak).
     - Kemampuan rebuild penuh (`--full-refresh` / truncate-reload di non-prod atau window backfill) menghasilkan hasil identik dengan eksekusi incremental.
   - Hindari penggunaan fungsi waktu berjalan mentah (`NOW()`, `CURRENT_TIMESTAMP()`) untuk memotong window bisnis; gunakan parameter window/partition eksplisit dari orchestrator atau watermark sumber.

4. **SQL Hygiene & Cost Control:**
   - **Dilarang `SELECT *`** di model transformasi (termasuk antar-model internal) kecuali pada CTE impor raw paling awal sebelum daftar kolom eksplisit dipilih. Sebutkan kolom dan tipe hasil casting secara eksplisit agar perubahan skema hulu tidak merusak hilir diam-diam.
   - Wajib sertakan **filter partisi** saat membaca tabel raw/fact berukuran besar, terutama pada eksekusi incremental.
   - Terapkan struktur **CTE bertahap** (*import → clean/logic → final*) yang terbaca dari atas ke bawah:
     ```sql
     with source_orders as (
       select order_id, customer_id, status, amount_cents, updated_at, _ingested_at
       from raw.orders
       where updated_at >= :window_start
     ),
     deduped_orders as (
       select
         order_id,
         customer_id,
         lower(trim(status)) as order_status,
         cast(amount_cents as decimal(18, 2)) / 100 as order_amount,
         updated_at
       from source_orders
       qualify row_number() over (
         partition by order_id
         order by updated_at desc, _ingested_at desc
       ) = 1
     ),
     final as (
       select order_id, customer_id, order_status, order_amount, updated_at
       from deduped_orders
     )
     select * from final
     ```
     *(Catatan: `SELECT * FROM final` hanya diizinkan pada baris terakhir jika CTE `final` sudah mencantumkan daftar kolom eksplisit.)*
   - Hindari subquery bersarang mendalam (*nested subqueries*) lebih dari 1 level; pecah ke CTE bernama jelas atau model intermediate terpisah.

5. **Lookup, Mapping & Seed Table:**
   - Dilarang menanam daftar mapping bisnis panjang (kode channel, kategori produk, pemetaan status vendor, tarif pajak, daftar hari libur) lewat blok `CASE WHEN` berulang di banyak model SQL.
   - Simpan mapping referensi di **seed/lookup table** berversi di repositori (mis. `seeds/ref_channel_mapping.csv` atau tabel `ref_*`) dan `LEFT JOIN` secara terpusat agar perubahan aturan bisnis cukup diedit di satu tempat.

<!-- checklist -->
- [ ] Seluruh nama tabel dan kolom memakai `snake_case`, timestamp UTC berakhiran `_at`, boolean `is_`/`has_`, dan nilai uang memakai `DECIMAL`/`NUMERIC` atau integer minor-unit (bebas `FLOAT`/`DOUBLE`)
- [ ] Setiap model mendefinisikan grain eksplisit, memiliki unique/surrogate key terverifikasi, dan bebas dari fanout join atau tambalan `SELECT DISTINCT`
- [ ] Model incremental menerapkan lookback window untuk late-arriving data serta deduplikasi deterministik dengan tie-breaker stabil
- [ ] Tidak ada `SELECT *` liar di model transformasi, tabel besar difilter pada kolom partisi, dan query mengikuti pola CTE `import -> logic -> final`
- [ ] Pemetaan referensi/kategori bisnis disimpan pada tabel seed/lookup berversi, bukan duplikasi `CASE WHEN` panjang
