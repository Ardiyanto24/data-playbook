---
id: warehouse/modeling/obt-wide
domain: warehouse
group: modeling
title: One Big Table (OBT / Wide Denormalized)
description: Tabel lebar denormalisasi siap baca untuk engine columnar/OLAP dan BI tanpa join runtime yang mahal
order: 31
conflicts:
  - warehouse/modeling/kimball-dimensional
  - warehouse/modeling/kimball-plus-obt
  - warehouse/modeling/data-vault
---

## Pemodelan One Big Table (OBT / Wide Denormalized)

Sajikan tabel analitik utama dalam bentuk **tabel lebar denormalisasi (`obt_*` atau `mart_*`)** yang sudah menggabungkan seluruh atribut dimensi penting pada saat transformasi sehingga query BI/OLAP berjalan tanpa `JOIN` runtime.

1. **Desain Grain & Struktur Kolom:**
   - Tetapkan **satu grain atomik yang tegas** per OBT (mis. `obt_order_items`: 1 baris per `order_item_id`, bukan mencampur order dan refund mentah tanpa aturan baris).
   - Kelompokkan urutan kolom secara konsisten agar mudah dibaca:
     1. Primary/surrogate key & foreign key bisnis (`order_item_sk`, `order_id`, `customer_id`).
     2. Kolom waktu & partisi (`order_date`, `ordered_at`, `settled_at`).
     3. Atribut dimensi dengan prefiks jelas (`customer_segment`, `customer_region`, `product_category`, `channel_name`) — dilarang memakai nama ambigu seperti `name`, `status`, atau `type` tanpa prefiks entitas.
     4. Metrik numerik eksak (`gross_amount`, `discount_amount`, `net_amount`, `quantity`).
     5. Metadata teknis (`_ingested_at`, `_updated_at`).

2. **Pencegahan Double-Counting pada Denormalisasi:**
   - Ketika kolom level header (mis. `order_shipping_fee` atau `order_voucher_amount`) ditaruh pada OBT ber-grain item (`obt_order_items`), **dilarang** membiarkan kolom itu di-`SUM()` mentah tanpa peringatan/alokasi.
   - Pilih salah satu dari dua pola aman:
     - **Alokasikan secara proporsional** ke level item (mis. `allocated_shipping_fee`) sehingga `SUM(allocated_shipping_fee)` per order identik dengan total header, **atau**
     - Beri sufiks eksplisit (`order_level_shipping_fee`) dan sediakan OBT terpisah ber-grain header (`obt_orders`) untuk metrik level header.

3. **Kontrol Ukuran & Evolusi Skema:**
   - Hindari memasukkan kolom teks bebas raksasa (payload JSON mentah, deskripsi HTML panjang) ke dalam OBT yang sering di-scan penuh.
   - Optimalkan penyimpanan engine columnar: partisi berdasarkan tanggal bisnis dan urutkan/cluster pada kolom filter utama (`tenant_id`, `order_date`, `channel_code`).
   - Pastikan seluruh sumber dimensi dideduplikasi terlebih dahulu sebelum di-`LEFT JOIN` saat membangun OBT agar jumlah baris OBT sama persis dengan tabel fakta dasar (*zero row inflation*).

<!-- checklist -->
- [ ] Setiap OBT memiliki satu grain atomik yang jelas dengan row count terverifikasi sama persis dengan sumber utamanya (zero fanout)
- [ ] Seluruh atribut dimensi di dalam OBT memakai prefiks entitas yang tidak ambigu (mis. `customer_status`, `order_status`, bukan `status`)
- [ ] Nilai level header yang hadir di OBT level item telah dialokasikan proporsional atau dipisah ke OBT ber-grain header agar anti double-counting
- [ ] OBT dipartisi dan di-cluster mengikuti pola filter utama BI/Serving tanpa membawa kolom payload teks raksasa yang tidak terpakai
