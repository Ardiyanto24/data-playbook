---
id: warehouse/modeling/kimball-dimensional
domain: warehouse
group: modeling
title: Kimball Dimensional Modeling (Star Schema)
description: Pemodelan Star Schema dengan tabel fact_* dan dim_* berbasis conformed dimensions, surrogate key, dan grain eksplisit
order: 30
conflicts:
  - warehouse/modeling/obt-wide
  - warehouse/modeling/kimball-plus-obt
  - warehouse/modeling/data-vault
---

## Pemodelan Kimball Dimensional (Star Schema)

Rancang model inti DWH sebagai **Star Schema** yang memisahkan proses bisnis numerik (**`fct_*`**) dari atribut konteks deskriptif (**`dim_*`**).

1. **Desain Tabel Fakta (`fct_*`):**
   - Setiap tabel fakta merepresentasikan **satu proses bisnis** dengan grain tunggal yang konsisten (Transaction Fact, Periodic Snapshot Fact, atau Accumulating Snapshot Fact). Dilarang mencampur dua grain berbeda (mis. level header order dan level item order) dalam satu tabel fakta.
   - Berisi foreign key menuju dimensi (`date_key`, `customer_sk`, `product_sk`), degenerate dimensions yang relevan (`order_number`, `invoice_number`), dan ukuran numerik (*additive* / *semi-additive* metrics) bertipe eksak.
   - Hindari menyalin banyak kolom deskriptif dimensi yang sering berubah ke dalam tabel fakta; biarkan atribut deskriptif hidup di `dim_*`.

2. **Desain Tabel Dimensi (`dim_*`):**
   - Gunakan **surrogate key** (`<entity>_sk`, mis. hash deterministik atas natural key + versi SCD bila berlaku) sebagai primary key dimensi dan simpan natural key sumber (`customer_id`, `sku_code`) sebagai atribut terpisah.
   - Pertahankan **Star Schema datar** (denormalisasi hierarki dimensi seperti `product → subcategory → category` langsung di `dim_product`), hindari **Snowflake Schema** bertingkat-tingkat yang memaksa rantai `JOIN` panjang saat analitik.
   - Sediakan **Conformed Dimensions** bersama (`dim_date` wajib tersedia sebagai tabel kalender pre-generated, plus `dim_customer`, `dim_product`, `dim_channel`) agar metrik lintas tabel fakta bisa di-drill-across secara konsisten.
   - Tangani *late-arriving dimension* (fakta masuk sebelum master dimensi tersedia) dengan baris sentinal unknown (mis. `sk = '-1'` / `'unknown'`) alih-alih meninggalkan FK `NULL` yang hilang saat `INNER JOIN`.

3. **Anti-Pattern yang Dilarang:**
   - Melakukan `JOIN` langsung antar dua tabel fakta (`fct_orders JOIN fct_payments`) pada grain yang berbeda sehingga menimbulkan duplikasi angka (*chasm trap*). Gabungkan melalui dimensi bersama atau agregasi ke grain seragam terlebih dahulu.
   - Menyimpan rasio pre-computed (*non-additive*, mis. `avg_order_value`, `margin_pct`) tanpa menyertakan pembilang dan penyebutnya (`gross_revenue`, `order_count`, `net_profit`).

<!-- checklist -->
- [ ] Setiap tabel `fct_*` memiliki satu grain tunggal yang terdokumentasi dan tidak mencampur level header dengan level item
- [ ] Tabel `dim_*` menggunakan surrogate key (`*_sk`), menyimpan natural key sumber, dan berbentuk datar (Star Schema, bukan Snowflake bertingkat)
- [ ] Tabel `dim_date` tersedia dan conformed dimensions dipakai konsisten lintas fakta beserta baris sentinel unknown untuk late-arriving key
- [ ] Metrik rasio di tabel fakta selalu disertai komponen pembilang dan penyebut additive agar aman diagregasi ulang
