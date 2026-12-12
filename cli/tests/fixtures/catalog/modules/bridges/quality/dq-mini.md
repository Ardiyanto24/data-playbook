---
id: bridges/quality/dq-mini
domain: bridge
group: quality
title: DQ Mini
description: Uji kualitas lintas pipeline
order: 10
---

<!-- target: ingestion -->
## Validasi Landing
Cek skema ringan saat landing.

<!-- checklist -->
- [ ] Schema check aktif
- [ ] Row count tercatat

<!-- target: warehouse -->
## Schema Tests DWH
Jalankan not_null dan unique.

<!-- checklist -->
- [ ] Primary key unik
- [ ] Freshness dicek

<!-- target: serving -->
## Rekonsiliasi Serving
Bandingkan row count dan sum metrik kunci.

<!-- checklist -->
- [ ] Row count cocok
- [ ] Sum metrik cocok
