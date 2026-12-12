---
id: ingestion/landing/obj-mini
domain: ingestion
group: landing
title: Object Storage Landing Mini
description: Landing file Parquet di Object Storage
order: 40
provides:
  - landing:object-storage
---

<!-- target: ingestion -->
## Object Storage Landing
Simpan file Parquet berpartisi tanggal.

<!-- checklist -->
- [ ] Partisi dt=YYYY-MM-DD
- [ ] File immutable

<!-- target: warehouse -->
## Baca Object Storage Landing
Baca file Parquet terpartisi dari landing zone.

<!-- checklist -->
- [ ] Filter partisi diterapkan
- [ ] Schema divalidasi saat load
