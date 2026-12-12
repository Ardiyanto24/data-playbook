---
id: consumption/isolation/tenant-rls-isolated
domain: consumption
group: isolation
title: Isolasi Akses Multi-Tenant (RLS & Signed Context)
description: Isolasi baris ketat berbasis tenant_id menggunakan PostgreSQL Row-Level Security (RLS) dan/atau signed tenant context (JWT) di Data API untuk proyek multi-tenant.
order: 21
conflicts:
  - consumption/isolation/per-consumer-role
  - warehouse/tenancy/single-tenant
---

## Model Isolasi Akses: Multi-Tenant (RLS & Signed Context)

Untuk proyek `multi-tenant`, kebocoran data lintas-tenant (*cross-tenant data leak*) adalah insiden keamanan kritis (Severity 1). Isolasi wajib ditegakkan secara berlapis (*defense in depth*) pada level database (Row-Level Security) dan/atau level Data API (signed JWT context), serta tetap memisahkan role per kelas konsumen.

### Aturan Wajib (Do)

1. **`tenant_id` Wajib & Tidak Boleh NULL:** Setiap tabel dan view di Serving Layer yang memuat data milik tenant wajib memiliki kolom `tenant_id NOT NULL` dan berada di posisi terdepan composite index (mis. `(tenant_id, order_date DESC)`) agar filter isolasi selalu cepat.
2. **PostgreSQL Row-Level Security (RLS) Fail-Closed:**
   - Aktifkan `ALTER TABLE ... ENABLE ROW LEVEL SECURITY;` dan `ALTER TABLE ... FORCE ROW LEVEL SECURITY;` pada seluruh tabel multi-tenant.
   - Pastikan policy bersifat **fail-closed**: jika variabel sesi `app.current_tenant_id` tidak di-set atau kosong, query wajib mengembalikan **0 baris** (bukan seluruh tabel!).
   - Gunakan `SET LOCAL app.current_tenant_id = '<tenant_id>';` di dalam transaksi per request (aman terhadap connection pooling PgBouncer mode `transaction`).
   - Role konsumen dilarang memiliki atribut `BYPASSRLS` atau `SUPERUSER`.
3. **Signed Tenant Context di Data API & Embedded BI:**
   - `tenant_id` **wajib diekstrak dari klaim JWT / token sesi terverifikasi di sisi server**, bukan dipercaya dari query string (`?tenant_id=...`), header mentah klien, atau request body!
   - Bila seorang pengguna berhak mengakses lebih dari satu tenant (multi-workspace), verifikasi keanggotaan `user_id ↔ tenant_id` di sisi server sebelum menetapkan `app.current_tenant_id`.
4. **Tetap Pisahkan Role Konsumen & Admin Internal:** Pisahkan role `app_tenant_reader` (wajib tunduk RLS), `bi_internal_reader` (khusus analitik agregasi internal terotorisasi penuh di jaringan privat), dan `serving_writer` (hanya untuk pipeline push).
5. **Uji Isolasi Cross-Tenant Otomatis di CI:** Wajib ada integration test yang mencoba membaca data Tenant B menggunakan konteks/token Tenant A (serta tanpa konteks `app.current_tenant_id`) dan memverifikasi hasilnya selalu 0 baris / `403 Forbidden`.

### Larangan Keras (Don't)

- **Dilarang mempercayai parameter `tenant_id` dari input klien (query param/body)** tanpa verifikasi terhadap token autentikasi server-side.
- **Dilarang memakai `SET app.current_tenant_id` level sesi (non-`LOCAL`)** pada connection pool bersama (memicu kebocoran konteks tenant ke request berikutnya di koneksi yang sama!).
- **Dilarang memberikan atribut `BYPASSRLS`** kepada role aplikasi, Data API, atau embedded dashboard.
- **Dilarang men-cache respons API atau query BI tanpa memasukkan `tenant_id` ke dalam cache key**.

### Contoh Pola Fail-Closed RLS (PostgreSQL)

```sql
ALTER TABLE serving_internal.sales_daily ENABLE ROW LEVEL SECURITY;
ALTER TABLE serving_internal.sales_daily FORCE ROW LEVEL SECURITY;

CREATE POLICY tenant_isolation_select
  ON serving_internal.sales_daily
  FOR SELECT
  TO app_tenant_reader
  USING (
    tenant_id = NULLIF(current_setting('app.current_tenant_id', true), '')
  );
```

```sql
-- Di dalam transaksi tiap request Data API (aman untuk PgBouncer transaction mode):
BEGIN READ ONLY;
  SELECT set_config('app.current_tenant_id', $1, true); -- true = SET LOCAL
  SELECT order_date, net_revenue, _synced_at
  FROM serving.v_sales_daily_v1
  WHERE order_date >= $2
  ORDER BY order_date DESC
  LIMIT $3;
COMMIT;
```

<!-- checklist -->
- [ ] Seluruh tabel multi-tenant mengaktifkan `ENABLE` + `FORCE ROW LEVEL SECURITY` dengan policy fail-closed (0 baris jika `app.current_tenant_id` kosong) dan role aplikasi tidak memiliki `BYPASSRLS`.
- [ ] `tenant_id` selalu diambil dari klaim token terverifikasi server-side, diset via `set_config(..., true)` (`SET LOCAL`) di dalam transaksi, dan selalu menjadi bagian dari cache key.
- [ ] Automated test memverifikasi akses lintas-tenant (Tenant A → data Tenant B) dan akses tanpa konteks selalu ditolak / mengembalikan 0 baris.
