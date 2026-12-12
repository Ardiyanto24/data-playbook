---
id: git/team/multi-role
domain: git
group: team
title: "Skala Tim: Multi-Role & CODEOWNERS"
description: Tata kelola PR lintas peran (Data Engineer, Analytics Engineer, Consumer/Backend/BI, Platform Ops) dengan file .github/CODEOWNERS dan persetujuan wajib per batas domain.
order: 21
conflicts:
  - git/team/solo
---

## Skala Tim & Alur PR: Multi-Role (`CODEOWNERS`)

Dirancang untuk tim dengan pembagian tanggung jawab lintas peran (Data Engineer, Analytics Engineer, Backend/BI Consumer, Platform/Infra) agar perubahan lintas-batas tidak merusak tim lain secara sepihak.

### Aturan `CODEOWNERS` & Review Lintas Peran
- **Wajib `.github/CODEOWNERS` Terstruktur:** petakan kepemilikan direktori secara eksplisit:

```text
# .github/CODEOWNERS (sesuaikan handle tim proyek)
/ingestion/        @org/data-engineering
/orchestration/    @org/data-engineering
/warehouse/        @org/analytics-engineering
/serving/          @org/data-engineering @org/analytics-engineering
/contracts/        @org/data-engineering @org/analytics-engineering @org/data-consumers
/consumption/      @org/data-consumers @org/data-engineering
/ops/              @org/platform-ops @org/data-engineering
```

- **Require Code Owner Reviews:** aktifkan aturan branch protection *Require review from Code Owners* (`>= 1` approval dari tim pemilik direktori; perubahan di `contracts/` atau breaking change di `serving/` wajib mendapat persetujuan baik dari sisi produser data maupun konsumen App/BI).
- **Template PR Standar (`.github/PULL_REQUEST_TEMPLATE.md`):** setiap PR wajib mengisi:
  - Ringkasan perubahan & domain terdampak.
  - Dampak skema / kontrak (*Additive* vs *Breaking*).
  - Bukti uji (hasil `pytest`, `dbt build`, atau link run Slim CI).
  - Rencana rollback / backfill pasca-merge (bila diperlukan).
- **Dismiss Stale Approvals:** aktifkan opsi membatalkan approval lama bila ada commit baru yang mengubah logika/SQL signifikan pasca-review.

<!-- checklist -->
- [ ] File `.github/CODEOWNERS` memetakan pemilik tiap direktori domain termasuk persetujuan lintas produser & konsumen pada `contracts/` dan `serving/`.
- [ ] Branch protection mewajibkan approval Code Owners dan status checks CI hijau sebelum merge.
- [ ] Template PR standar aktif dan mengharuskan dokumentasi dampak skema, bukti uji, serta rencana backfill/rollback.
