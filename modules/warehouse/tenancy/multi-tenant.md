---
id: warehouse/tenancy/multi-tenant
domain: warehouse
group: tenancy
title: Multi-Tenant Warehouse
description: Isolasi data multi-klien/organisasi dalam satu DWH berbasis tenant_id wajib yang disinkronkan hingga Serving dan Consumption
order: 71
provides:
  - tenancy:multi
conflicts:
  - warehouse/tenancy/single-tenant
---

<!-- target: warehouse -->

## Model Tenancy: Multi-Tenant Warehouse (Isolasi `tenant_id`)

Satu DWH melayani banyak klien/organisasi independen; **kebocoran data lintas-tenant adalah insiden keamanan tingkat kritis (P0)**. Seluruh model wajib mematuhi aturan isolasi `tenant_id` berikut:

1. **Kolom `tenant_id` Wajib & Non-Null:**
   - Setiap tabel `staging`/`silver`, `fct_*`, `dim_*` (kecuali dimensi global murni seperti `dim_date` dan `dim_currency`), serta `mart_*`/`obt_*` **wajib memiliki kolom `tenant_id NOT NULL`** dengan nama dan tipe data 100% seragam di seluruh DWH.
   - Dilarang mengandalkan `tenant_id` opsional atau menurunkannya hanya lewat join terlambat di lapisan Mart; `tenant_id` wajib melekat sejak lapisan `raw`/`staging` pertama kali data masuk.

2. **Kunci Surrogate, `JOIN` & `GROUP BY` Anti-Cross-Tenant:**
   - Setiap **surrogate key** (`*_sk`) dan **`unique_key`** pada model incremental wajib memasukkan `tenant_id` sebagai bagian dari komposit key (mis. `hash(tenant_id, order_id)`) agar ID sumber yang kebetulan sama antar dua klien tidak pernah saling menimpa.
   - Setiap **`JOIN`** antar tabel ber-tenant **wajib menyertakan `a.tenant_id = b.tenant_id`** pada klausa `ON` — bahkan saat join menggunakan surrogate key — sebagai lapisan pertahanan ganda (*defense in depth*).
   - Setiap agregasi (`GROUP BY`) dan window function (`PARTITION BY`) wajib menyertakan `tenant_id` kecuali pada tabel metrik agregat internal platform yang secara eksplisit ditandai `platform_internal_only` dan tidak pernah diekspos ke tenant.

3. **Partitioning, Clustering & Pengujian Isolasi:**
   - Letakkan `tenant_id` sebagai kolom awal pada `CLUSTER BY` / `ORDER BY` / composite index (`(tenant_id, order_date)`) agar query per tenant dan backfill/offboarding 1 tenant berjalan cepat.
   - Uji `not_null` pada `tenant_id` wajib aktif pada seluruh model, plus test integritas yang memverifikasi tidak ada baris `fct_*` yang merujuk ke `dim_*` dengan `tenant_id` berbeda.
   - Sediakan prosedur **tenant offboarding / deletion** teruji (penghapusan data berdasarkan `tenant_id` pada seluruh lapisan) sesuai kewajiban kontrak privasi.

<!-- checklist -->
- [ ] Seluruh tabel non-global di Warehouse memiliki kolom `tenant_id NOT NULL` bertipe seragam sejak lapisan `raw`/`staging`
- [ ] Seluruh surrogate key, `unique_key` incremental, klausa `JOIN ON`, dan `PARTITION BY` window menyertakan `tenant_id` secara eksplisit
- [ ] `tenant_id` dimasukkan pada leading key `CLUSTER BY`/`ORDER BY`/index serta diuji `not_null` dan bebas cross-tenant FK mismatch
- [ ] Tersedia prosedur backfill dan penghapusan data (offboarding) terisolasi per `tenant_id`

<!-- target: serving -->

## Sinkronisasi Multi-Tenant pada Serving Layer

1. **Integritas `tenant_id` & Indeks Serving:**
   - Setiap tabel/view di Serving Store yang menyajikan data klien wajib mempertahankan kolom **`tenant_id NOT NULL`** dan menempatkan **`tenant_id` sebagai kolom pertama pada seluruh composite index utama** (mis. `(tenant_id, order_date DESC)`, `(tenant_id, status, updated_at)`).
   - Pada strategi **Incremental Upsert / Partition Replace**, filter dan kunci conflict (`ON CONFLICT (tenant_id, id)`) wajib menyertakan `tenant_id` agar pembaruan satu tenant tidak pernah memengaruhi baris milik tenant lain.
   - Rekonsiliasi DWH ↔ Serving wajib membandingkan *row count* dan metrik kunci **dikelompokkan per `tenant_id`** (bukan hanya total global) agar kesalahan alokasi antar-tenant langsung terdeteksi sebelum swap.

2. **Isolasi Beban & Cache Key:**
   - Bila memakai Redis/Valkey atau cache layer, **wajib awali setiap cache key dengan `tenant:<tenant_id>:`** agar tidak pernah terjadi tabrakan cache lintas-klien.
   - Pada arsitektur `multi-cadence-push`, isolasikan kegagalan push per tenant/grup agar satu tenant dengan volume anomali (*noisy neighbor*) tidak memblokir kesegaran data seluruh tenant lain.

<!-- checklist -->
- [ ] Seluruh tabel Serving mempertahankan `tenant_id NOT NULL` dengan `tenant_id` sebagai kolom terdepan pada composite index utama
- [ ] Mekanisme upsert/swap dan rekonsiliasi DWH <-> Serving memverifikasi kesesuaian data pada level per `tenant_id`
- [ ] Seluruh key cache (jika menggunakan Redis/Valkey) memakai prefiks eksplisit `tenant:<tenant_id>:` untuk mencegah tabrakan lintas-klien

<!-- target: consumption -->

## Isolasi Akses Multi-Tenant di Lapisan Consumption

1. **Zero Trust pada Input Klien:**
   - Nilai `tenant_id` yang dipakai untuk memfilter query **dilarang keras** dipercaya langsung dari query string URL, body HTTP, atau parameter filter dashboard yang bisa diubah user.
   - Konteks `tenant_id` wajib berasal dari **token autentikasi terverifikasi (signed JWT / session server / signed embed token)** lalu disuntikkan ke sesi DB (`SET LOCAL app.current_tenant_id = ...` untuk RLS) atau ke parameter terikat query Data API.

2. **Defense-in-Depth & Pengujian Kebocoran:**
   - Wajib terapkan **isolasi baris tegas** di lapisan akses (PostgreSQL RLS + policy `USING (tenant_id = current_setting('app.current_tenant_id', true))` yang gagal-tertutup saat setting kosong, atau lapisan repository Data API yang memaksa filter `tenant_id` pada setiap query).
   - Wajib memiliki **automated integration test lintas-tenant** yang memverifikasi bahwa kredensial Tenant A selalu mendapat `0 baris` / `403` / `404` saat mencoba mengakses resource ID milik Tenant B (termasuk lewat export file dan embedded dashboard).

<!-- checklist -->
- [ ] `tenant_id` selalu diambil dari kredensial/token terverifikasi (bukan parameter mentah klien) dan diikat paksa pada sesi DB/query API
- [ ] Mekanisme isolasi baris (RLS atau enforced query guard) bersifat fail-closed bila konteks `tenant_id` tidak terpasang
- [ ] Tersedia integration test otomatis yang membuktikan Tenant A tidak dapat membaca data, export, maupun chart milik Tenant B
