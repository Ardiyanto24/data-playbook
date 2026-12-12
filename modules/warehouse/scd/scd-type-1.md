---
id: warehouse/scd/scd-type-1
domain: warehouse
group: scd
title: SCD Type 1 (Overwrite Current State)
description: Dimensi hanya menyimpan atribut kondisi terbaru tanpa melacak riwayat perubahan nilai lama
order: 80
conflicts:
  - warehouse/scd/scd-type-2
---

## Pola Historis Dimensi: SCD Type 1 (Overwrite Nilai Terbaru)

Pada **SCD Type 1**, setiap tabel dimensi (`dim_*`) menyimpan **tepat 1 baris per entitas unik** dengan nilai atribut paling mutakhir. Perubahan atribut (mis. perubahan nama kategori produk atau segmen pelanggan) langsung menimpa nilai lama.

1. **Aturan Implementasi:**
   - Primary/surrogate key dimensi diturunkan murni dari **natural business key** (plus `tenant_id` pada multi-tenant dan `source_system` jika multi-sumber): 1 entitas = 1 key tetap sepanjang waktu.
   - Pembaruan dimensi memakai strategi **full rebuild atomic** (untuk dimensi kecil–menengah) atau **`MERGE` / `DELETE+INSERT`** deterministik berbasis `ROW_NUMBER() OVER (PARTITION BY business_key ORDER BY updated_at DESC, _ingested_at DESC) = 1`.
   - Simpan kolom metadata operasional `first_seen_at` dan `last_updated_at` (UTC) agar tim tetap mengetahui kapan entitas pertama muncul dan terakhir berubah.

2. **Batasan & Komunikasi Eksplisit ke Bisnis:**
   - Pahami konsekuensinya: jika kategori sebuah produk atau wilayah sales berubah hari ini, **laporan historis bulan lalu ikut berubah** mengikuti atribut terbaru saat di-join ke `dim_*`.
   - Untuk nilai transaksi historis yang **tidak boleh berubah** meski master berubah (mis. harga jual saat transaksi, biaya modal saat terjual, tarif pajak saat invoice terbit), **wajib bekukan (snapshot) langsung sebagai kolom pada tabel fakta (`fct_*`)**, bukan bergantung pada `dim_*` SCD Type 1.
   - Jika suatu saat bisnis membutuhkan pelacakan historis penuh atas atribut dimensi (mis. analisis perubahan tier pelanggan dari waktu ke waktu), rencanakan upgrade ke `scd-type-2`.

<!-- checklist -->
- [ ] Setiap tabel `dim_*` memiliki tepat 1 baris per natural key (diuji `unique` & `not_null`) tanpa duplikasi versi
- [ ] Pembaruan dimensi memilih versi terbaru secara deterministik dengan tie-breaker stabil (`updated_at DESC, _ingested_at DESC`)
- [ ] Nilai historis yang wajib beku pada saat transaksi (seperti harga unit, diskon, tarif pajak) disimpan langsung di tabel `fct_*`, bukan hanya di `dim_*`
- [ ] Kolom `last_updated_at` UTC tercatat pada dimensi untuk audit kesegaran atribut master
