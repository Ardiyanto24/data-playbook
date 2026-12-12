---
id: bridges/conventions/_core
domain: bridge
group: _core
title: Bridge Conventions Core
description: Konvensi bersama lintas-domain DE
order: 0
---

<!-- target: ingestion -->
## Konvensi UTC & Metadata
Simpan timestamp UTC.

<!-- checklist -->
- [ ] Timestamp UTC konsisten
- [ ] Kolom sistem berawalan underscore

<!-- target: warehouse -->
## Konvensi UTC & Anti-Float
Uang wajib DECIMAL/integer.

<!-- checklist -->
- [ ] Anti FLOAT untuk uang
- [ ] Timestamp UTC konsisten

<!-- target: serving -->
## Konvensi Freshness Serving
Sertakan _synced_at UTC.

<!-- checklist -->
- [ ] Kolom _synced_at tersedia
- [ ] Timestamp UTC konsisten
