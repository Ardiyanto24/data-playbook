---
id: orchestration/trigger/asset-freshness-driven
domain: orchestration
group: trigger
title: Asset & Freshness-Driven Trigger
description: Pemicuan otomatis aset downstream berdasarkan pembaruan aset upstream yang lulus Quality Gate serta deklarasi kebijakan freshness (SLA).
order: 42
requires:
  - orchestration/model/asset-based
---

## Strategi Trigger: Asset & Freshness-Driven

Eksekusi downstream (Silver/Gold Mart hingga Serving) tidak dijadwalkan dengan cron terpisah yang menebak waktu selesai upstream, melainkan dipicu otomatis saat aset upstream terbarui dan lulus Quality Gate atau saat melewati ambang kebijakan kesegaran (*freshness policy*).

### Aturan Declarative Automation & Freshness
- **Pemicuan Berbasis Kelengkapan Upstream:** aset downstream yang bergantung pada beberapa aset upstream (mis. `fct_orders` membutuhkan `raw_orders` + `raw_payments`) wajib menunggu **seluruh** upstream wajib terbarui pada partisi/window yang sesuai sebelum dieksekusi, mencegah *partial-join* data timpang.
- **Gate Wajib Sebelum Trigger:** event materialisasi upstream hanya boleh memicu downstream bila seluruh *blocking asset checks* / Quality Gate pada aset tersebut berstatus **PASS**.
- **Anti Trigger Storm (Coalescing / Debounce):** bila aset upstream berfrekuensi tinggi (mis. tiap 5 menit) sementara aset downstream cukup segar tiap 1 jam, terapkan kebijakan *freshness* / coalescing (mis. `maximum_lag_minutes=60` atau `AutomationCondition.on_cron` + `any_deps_updated`) agar downstream tidak berjalan berlebihan setiap 5 menit.
- **Anti-Loop & Audit Trail:** dilarang menciptakan trigger siklik antar-aset; pastikan setiap run yang dipicu otomatis mencatat alasan pemicu (*upstream asset version / partition key*) di log/event metadata untuk kemudahan audit.

<!-- checklist -->
- [ ] Aset downstream dengan banyak upstream menunggu seluruh dependensi wajib selesai dan lulus blocking Quality Gate sebelum berjalan.
- [ ] Kebijakan freshness/coalescing dikonfigurasi untuk mencegah trigger berlebihan saat cadence upstream lebih cepat daripada downstream.
- [ ] Seluruh relasi trigger antar-aset bersifat asiklik (DAG valid) dan mencatat versi/partisi upstream pemicu di metadata run.
