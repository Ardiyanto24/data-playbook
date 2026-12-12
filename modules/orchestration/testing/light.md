---
id: orchestration/testing/light
domain: orchestration
group: testing
title: "Testing Orchestration Ringan (MVP)"
description: "DAG integrity test otomatis memastikan seluruh definisi DAG/Asset dapat di-parse bebas syntax error dan bebas siklus (cycle)."
order: 80
conflicts:
  - orchestration/testing/standard
  - orchestration/testing/strict
---

## Strategi Testing Orchestration Ringan (MVP)
Mencegah kesalahan sepele yang membuat scheduler gagal memuat pipeline saat deploy:
- **DAG / Asset Integrity Test:** tulis test otomatis yang memuat seluruh definisi DAG/Asset/flow (mis. `DagBag` Airflow, `Definitions` Dagster, validasi YAML Kestra, atau syntax check Cron/systemd) dan memverifikasi:
  - 0 import/syntax error.
  - 0 circular dependency (cycle).
  - Tidak ada ID DAG/Asset duplikat.

<!-- checklist -->
- [ ] Integrity test memuat seluruh definisi DAG/Asset dengan 0 import error dan 0 cycle
- [ ] Tidak ada ID DAG, flow, atau asset yang duplikat
