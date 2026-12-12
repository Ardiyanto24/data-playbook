---
id: git/versioning/scoped
domain: git
group: versioning
title: "Strategi Versioning: Scoped Per-Unit / Micro-App"
description: Versi SemVer independen per unit deploy (ingestor, warehouse, serving, api) agar rilis dan rollback tiap komponen tidak saling memaksa rebuild menyeluruh.
order: 31
conflicts:
  - git/versioning/unified
---

## Strategi Versioning: Scoped Per-Unit (`<unit>@X.Y.Z`)

Setiap unit deploy independen dalam monorepo memiliki siklus versi SemVer sendiri sehingga perbaikan pada 1 extractor tidak memaksa rebuild atau redeploy seluruh DWH maupun Data API. Sangat cocok dipasangkan dengan `isolated-extractors` dan `thin-orchestrator-containers`.

### Konvensi Penamaan Tag Scoped
Gunakan format `<domain>/<unit>@<semver>` atau `<unit>@<semver>` secara konsisten di seluruh repositori:
- Extractor terisolasi: `ingestor/commerce-orders@1.2.0`, `ingestor/billing-api@1.0.3`
- Proyek transformasi DWH: `warehouse@2.1.0`
- Loader / migrasi Serving: `serving/pg-pusher@1.4.0`
- Backend Data API: `consumption/data-api@1.1.0`
- Definisi Orchestration: `orchestration@1.3.0`

### Aturan Build, Pinning, & Changelog Per-Unit
- **Path-Filtered Release CI:** workflow rilis hanya membangun dan memublikasikan container image untuk unit yang tag-nya diterbitkan (mis. push tag `ingestor/commerce-orders@1.2.0` membangun image `registry.internal/ingestor-commerce-orders:1.2.0`).
- **Pin Versi Eksplisit di Orchestrator:** file konfigurasi `orchestration/` wajib mem-pin versi image eksplisit tiap unit (dilarang `:latest`) sehingga upgrade unit selalu terekam sebagai PR eksplisit dan dapat di-rollback secara presisi per unit.
- **Changelog Lokal:** simpan `CHANGELOG.md` di dalam folder unit masing-masing (atau bagian terkelompok pada changelog rilis) dengan catatan kompatibilitas terhadap versi kontrak aktif.

<!-- checklist -->
- [ ] Setiap unit deploy independen memakai format tag SemVer scoped konsisten (`<unit>@X.Y.Z`) yang memicu build artifact khusus unit tersebut.
- [ ] Orchestrator mem-pin versi image eksplisit per unit (tanpa `:latest`) sehingga upgrade dan rollback dapat dilakukan per komponen secara aman.
