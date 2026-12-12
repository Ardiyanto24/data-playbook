---
id: warehouse/tenancy/single-tenant
domain: warehouse
group: tenancy
title: Single-Tenant Warehouse
description: DWH internal satu organisasi/perusahaan tanpa kompleksitas isolasi tenant_id lintas-klien
order: 70
provides:
  - tenancy:single
conflicts:
  - warehouse/tenancy/multi-tenant
  - consumption/isolation/tenant-rls-isolated
---

## Model Tenancy: Single-Tenant Warehouse

DWH melayani **satu organisasi/perusahaan internal** (meski memiliki banyak cabang, brand internal, atau kanal penjualan). Fokus utama adalah kesederhanaan skema, kecepatan query, dan kontrol akses berbasis peran bisnis (*role-based*).

1. **Desain Skema & Kunci Bisnis:**
   - Tidak perlu menyuntikkan kolom isolasi `tenant_id` wajib di setiap tabel atau memaksakan Row-Level Security (RLS) berbasis tenant.
   - Jika organisasi memiliki beberapa unit bisnis, cabang, toko internal, atau kanal penjualan, modelkan sebagai **dimensi bisnis biasa** (`dim_store`, `dim_branch`, `dim_channel`, `dim_business_unit`) — bukan tenant isolasi keamanan lintas-klien.
   - Pastikan tetap menyertakan `_source` atau `source_system` di kunci komposit bila beberapa sistem sumber internal memiliki ID numerik yang bisa bertabrakan (mis. `order_id` dari dua sistem POS berbeda) agar surrogate key tetap unik global.

2. **Pemisahan Hak Akses Internal:**
   - Meskipun single-tenant, tetap pisahkan hak akses berdasarkan **sensitivitas domain** (mis. `mart_finance` dan data gaji/HR dipisahkan schema/role dari `mart_operations`) sesuai prinsip *least privilege*.
   - Dilarang langsung mencampur data milik klien eksternal pihak ketiga ke dalam DWH single-tenant ini tanpa melakukan upgrade arsitektur resmi ke `multi-tenant` terlebih dahulu.

<!-- checklist -->
- [ ] Entitas cabang, toko internal, atau kanal dimodelkan sebagai dimensi bisnis normal tanpa overhead RLS tenant buatan
- [ ] Surrogate key menyertakan identitas sistem sumber bila terdapat lebih dari satu sistem internal yang berpotensi memiliki tabrakan ID
- [ ] Hak akses schema tetap dipisah berdasarkan sensitivitas departemen/domain internal (mis. finance/HR vs operasional)
- [ ] Tidak ada data klien eksternal pihak ketiga yang digabungkan ke DWH single-tenant tanpa migrasi resmi ke model multi-tenant
