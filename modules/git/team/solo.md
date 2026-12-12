---
id: git/team/solo
domain: git
group: team
title: "Skala Tim: Solo / Lean Self-Review"
description: Alur PR ringan tanpa CODEOWNERS kompleks untuk pengembang solo, tetap mengandalkan checklist self-review dan otomatisasi CI penuh sebagai pengaman.
order: 20
conflicts:
  - git/team/multi-role
---

## Skala Tim & Alur PR: Solo / Lean

Dirancang untuk 1 orang engineer (atau kolaborasi sangat kecil) agar proses tetap cepat tanpa hambatan birokrasi review, sambil tetap mengandalkan **CI otomatis + self-review checklist** untuk mencegah kesalahan fatal.

### Aturan Alur Solo
- **Tetap Lewat PR untuk Perubahan Berisiko:** gunakan Pull Request (meski di-approve/merge sendiri) minimal untuk perubahan skema DWH/Serving, DAG produksi, dan konfigurasi `ops/` agar CI berjalan penuh dan diff tercatat rapi.
- **Tanpa `CODEOWNERS` Wajib:** tidak perlu memaksakan minimal reviewer eksternal yang memblokir merge; sebagai gantinya, wajibkan seluruh status check CI hijau (`require status checks to pass`).
- **Self-Review Checklist Wajib di PR:** sebelum merge, periksa secara disiplin:
  1. Tidak ada file data, `.env`, atau kredensial terbawa di `git diff`.
  2. Perubahan SQL/migrasi aman idempoten dan tidak memutus query BI/App aktif.
  3. Seluruh checklist validasi pada `*_GUIDE.md` relevan telah dipenuhi.

<!-- checklist -->
- [ ] Perubahan pipeline, skema, dan ops tetap melewati CI status checks hijau sebelum masuk ke branch utama.
- [ ] Self-review memverifikasi tidak ada kebocoran data/secret serta kompatibilitas skema Serving dan BI terjaga.
