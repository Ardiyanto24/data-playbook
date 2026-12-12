---
id: bridges/contract/contract-pragmatic
domain: bridge
group: contract
title: "Data Contract: Pragmatic (Downstream-Focused)"
description: Fleksibel di lapisan hulu (raw/staging) namun menjaga backward compatibility disiplin pada batas Serving dan Consumption (view/OpenAPI).
order: 30
conflicts:
  - bridges/contract/contract-enforced
---

<!-- target: ingestion -->
## Data Contract: Pragmatic (Ingestion)

Lapisan Ingestion tetap lincah terhadap evolusi sumber (kolom baru dari API/OLTP dapat ditambahkan tanpa birokrasi berat), namun wajib melaporkan setiap perubahan yang memengaruhi kolom wajib.

### Aturan Pragmatic Contract di Ingestion
- **Lindungi Kolom Kunci:** pastikan kolom kunci (*primary key*, timestamp watermark, nominal utama, dan mata uang) tetap tervalidasi; kolom opsional baru dari sumber dapat mendarat sesuai kebijakan `schema-drift` proyek.
- **Log Perubahan Skema:** setiap deteksi kolom baru, tipe berubah, atau kolom hilang wajib dicatat sebagai `WARNING`/`ERROR` terstruktur agar tim DWH segera mengetahui sebelum Mart terpengaruh.

<!-- checklist -->
- [ ] Kolom kunci (ID, watermark, nominal, mata uang) tervalidasi di Ingestion dan setiap drift skema tercatat di log terstruktur.
- [ ] Penambahan kolom opsional di sumber tidak memecahkan proses extract secara tidak perlu.

<!-- target: warehouse -->
## Data Contract: Pragmatic (Warehouse)

Lapisan Staging/Intermediate bebas direfaktor untuk kebersihan kode, sementara tabel **Mart/Gold yang dipublikasikan ke Serving** dijaga stabilitas skemanya.

### Aturan Pragmatic Contract di Warehouse
- **Bebas Refaktor Internal:** struktur CTE, tabel intermediate, dan helper macro boleh diubah kapan saja selama output tabel Mart publik tetap kompatibel.
- **Additive-First di Mart Publik:** tambahkan kolom baru secara aditif pada Mart; hindari menghapus, me-rename, atau mempersempit tipe kolom Mart yang sedang dikonsumsi Serving/BI tanpa koordinasi terlebih dahulu.
- **Eksplisit Cast & Alias:** definisikan nama kolom dan tipe data secara eksplisit di CTE `final` setiap model Mart (dilarang `SELECT *` dari upstream).

<!-- checklist -->
- [ ] Seluruh model Mart publik mendefinisikan nama kolom dan `CAST` tipe data secara eksplisit pada CTE `final`.
- [ ] Perubahan pada tabel Mart publik dilakukan secara aditif dan tidak menghapus/me-rename kolom aktif secara sepihak.

<!-- target: serving -->
## Data Contract: Pragmatic (Serving)

Batas Serving adalah garis pertahanan utama kompatibilitas — perubahan skema di sini wajib aman terhadap konsumen yang sedang berjalan.

### Aturan Pragmatic Contract di Serving
- **Expand-Contract untuk Perubahan Breaking:** bila suatu kolom Serving perlu diganti nama atau tipe:
  1. **Expand:** tambahkan kolom baru berdampingan dengan kolom lama (`old_col` + `new_col`).
  2. **Migrate:** perbarui query BI/App ke kolom baru.
  3. **Contract:** hapus kolom lama hanya setelah seluruh konsumen terkonfirmasi migrasi.
- **Curated View sebagai Perisai:** bila konsumen membaca via Direct DB, gunakan view stabil (`serving.v_*` / `bi.*`) agar refaktor tabel fisik di baliknya tidak memutus query konsumen.

<!-- checklist -->
- [ ] Perubahan breaking kolom di Serving selalu mengikuti pola expand-contract (tambah kolom baru dulu sebelum hapus kolom lama).
- [ ] View terkurasi (`serving.*`/`bi.*`) menjaga stabilitas nama dan tipe kolom terhadap konsumen aktif.

<!-- target: consumption -->
## Data Contract: Pragmatic (Consumption)

Aplikasi dan BI mengonsumsi kolom yang terdokumentasi jelas tanpa ketergantungan pada perilaku implisit tabel internal.

### Aturan Pragmatic Contract di Consumption
- **Toleran terhadap Kolom Tambahan:** aplikasi/client Data API dan query BI wajib memilih kolom secara eksplisit (`SELECT col_a, col_b`, bukan `SELECT *`) dan mengabaikan field JSON baru yang tidak dikenal (*tolerant reader*).
- **Komunikasi Deprecation:** cantumkan catatan kolom deprecated di changelog/deskripsi view atau tag `deprecated: true` di OpenAPI sebelum penghapusan.

<!-- checklist -->
- [ ] Query BI dan klien Data API memilih kolom eksplisit serta toleran terhadap penambahan kolom/field baru.
- [ ] Kolom yang akan dihapus ditandai deprecated terlebih dahulu dan dikomunikasikan ke pemilik dashboard/aplikasi.

<!-- target: git -->
## Data Contract: Pragmatic (Git & CI)

Review PR berfokus pada pencegahan perubahan breaking tidak sengaja pada direktori `serving/` dan `consumption/`.

### Aturan Pragmatic Contract di CI
- **Breaking Change Flag di PR:** setiap PR yang mengubah DDL/view di `serving/` atau skema endpoint di `consumption/`/`api/` wajib mencantumkan bagian *"Dampak Skema & Konsumen"* pada deskripsi PR.
- **Validasi OpenAPI / Migrasi SQL:** bila memakai OpenAPI atau file migrasi Serving, CI wajib memvalidasi sintaks spesifikasi/migrasi tersebut agar bebas error sebelum merge.

<!-- checklist -->
- [ ] PR yang mengubah skema `serving/` atau `consumption/` mendokumentasikan dampak kompatibilitas konsumen secara eksplisit.
- [ ] CI memvalidasi sintaks migrasi DDL Serving dan/atau spesifikasi OpenAPI (bila aktif) sebelum merge.
