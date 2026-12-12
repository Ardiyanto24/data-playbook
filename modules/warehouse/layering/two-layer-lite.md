---
id: warehouse/layering/two-layer-lite
domain: warehouse
group: layering
title: Two-Layer Lite (Raw -> Mart)
description: Arsitektur 2 lapis ringkas (Raw langsung ke Mart) khusus proyek kecil/MVP dengan kompleksitas rendah
order: 22
conflicts:
  - warehouse/layering/medallion
  - warehouse/layering/staging-int-mart
---

## Arsitektur Layering Two-Layer Lite (Raw -> Mart)

Gunakan arsitektur 2 lapis pragmatis (**`raw`** → **`mart`**) untuk proyek kecil/MVP dengan jumlah sumber sedikit agar overhead maintenance dan latency build tetap minimal.

1. **Tanggung Jawab Setiap Lapisan:**
   - **`raw`:** menampung data mentah immutable dari proses ingestion beserta kolom audit (`_ingested_at`, `_source`, `_batch_id`). Dilarang dimodifikasi manual.
   - **`mart`:** melakukan casting tipe data, deduplikasi, join antar-sumber, dan perhitungan metrik akhir dalam satu lapisan model yang langsung siap dibaca Serving/BI.

2. **Disiplin Struktur Internal Model (Pengganti Staging):**
   - Karena tidak ada schema `staging`/`intermediate` terpisah, **setiap model `mart` wajib memisahkan tahap pembersihan dan logika via CTE berstruktur** (*`src_*` → `cleaned_*` → `joined_*` → `final`*).
   - Jika 1 tabel `raw` yang sama mulai dibersihkan/dideduplikasi berulang di **>= 3 model `mart` berbeda**, ekstrak CTE pembersihan itu menjadi 1 `view` helper internal (`_base_<source>_<entity>`) agar aturan casting tidak menyimpang (*drift*).
   - Setiap `mart` wajib dimaterialisasi sebagai `table` atau `incremental` (bukan `view` bertumpuk di atas `raw`) agar performa baca BI/Serving stabil.

3. **Sinyal Kapan Harus Upgrade Layering:**
   - Begitu jumlah tabel `mart` melebihi ~15–20 model atau jumlah sumber melebihi 3 sistem berbeda dengan logika join silang yang rumit, rencanakan migrasi ke `staging-int-mart` atau `medallion` (reconfigure playbook).
   - Jangan menambahkan schema lapis ketiga secara ad-hoc tanpa menyepakati standar baru di `WAREHOUSE_SPEC.md`.

<!-- checklist -->
- [ ] Seluruh tabel DWH terorganisasi ringkas hanya dalam dua schema utama: `raw` (immutable) dan `mart` (tabel final konsumen)
- [ ] Setiap model `mart` memisahkan tahap import/cleansing dan logika bisnis ke CTE terstruktur, bukan query monolitik datar
- [ ] Tabel `raw` yang dipakai ulang di >= 3 mart diekstrak ke view helper bersama agar aturan casting/dedup tidak terduplikasi
- [ ] Tabel `mart` dimaterialisasi secara fisik (`table`/`incremental`) sehingga konsumen tidak memindai `raw` langsung saat query
