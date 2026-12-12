---
id: warehouse/topology/domain-modular
domain: warehouse
group: topology
title: Domain-Modular Warehouse
description: Organisasi DWH modular per domain bisnis dengan conformed dimensions bersama, batas kontrak tegas, dan larangan circular dependency
order: 41
conflicts:
  - warehouse/topology/single-warehouse
---

## Topologi Domain-Modular Warehouse

Organisasikan model transformasi berdasarkan **domain bisnis** (mis. `commerce/`, `finance/`, `operations/`, `marketing/`) dengan satu lapisan bersama **`shared/` / `core/`** untuk *conformed dimensions*.

1. **Struktur Folder & Batas Kepemilikan:**
   ```text
   models/
     staging/<source>/              # 1:1 per sistem sumber
     shared/                        # conformed dimensions (dim_date, dim_customer, dim_product)
     domains/
       commerce/                    # model internal + mart publik domain commerce
       finance/                     # model internal + mart publik domain finance
       operations/                  # model internal + mart publik domain operations
   ```
   - Setiap domain memiliki **pemilik jelas** (*domain owner* di `WAREHOUSE_SPEC.md` / `CODEOWNERS`) dan membedakan model **private/internal** (`int_*` atau `access: private`) dari model **public/interface** (`fct_*`, `dim_*`, `mart_*` atau `access: public`).

2. **Aturan Ketat Lintas-Domain (Anti-Spaghetti & Anti-Cycle):**
   - **Dilarang *Circular Dependency* antar-domain:** jika `finance` membaca mart publik dari `commerce` (mis. `commerce.fct_orders`), maka `commerce` **dilarang keras** membaca model apa pun dari `finance`. Tetapkan hierarki arah dependensi antar-domain secara eksplisit di `WAREHOUSE_SPEC.md`.
   - **Dilarang Cross-Domain Private Import:** domain B hanya boleh mereferensikan tabel **public/mart** dari domain A atau entitas di `shared/`, tidak pernah model `intermediate`/internal milik domain A.
   - **Single Owner untuk Conformed Dimensions:** entitas lintas-domain (`dim_date`, `dim_customer`, `dim_product`, `dim_currency`) hanya boleh didefinisikan **satu kali** di `shared/` agar tidak muncul dua definisi `dim_customer` berbeda antar domain.

3. **Isolasi Eksekusi & Schema:**
   - Pisahkan schema output atau tag eksekusi per domain (`mart_commerce`, `mart_finance` atau tag `domain:commerce`, `domain:finance`) sehingga orchestrator bisa menjalankan, menguji, dan mem-backfill domain secara independen.

<!-- checklist -->
- [ ] Folder model dan tag/schema DWH dipisah tegas per domain bisnis plus satu folder `shared/` khusus conformed dimensions
- [ ] Tidak ada circular dependency antar-domain dan hirarki arah konsumsi lintas-domain terdokumentasi eksplisit
- [ ] Model suatu domain hanya mereferensikan output public/mart dari domain lain atau `shared/`, tidak pernah model internal/private domain lain
- [ ] Conformed dimensions (`dim_date`, `dim_customer`, `dim_product`) hanya didefinisikan satu kali di `shared/` tanpa duplikasi definisi
