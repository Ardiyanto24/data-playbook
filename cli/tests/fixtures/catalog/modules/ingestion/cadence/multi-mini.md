---
id: ingestion/cadence/multi-mini
domain: ingestion
group: cadence
title: Multi Cadence Mini
description: Jadwal berbeda per kelompok endpoint
order: 30
requires:
  - ingest:per-resource-dispatch
conflicts:
  - ingestion/topology/single-mini
---

## Multi-Cadence
Key state per source dan resource group.

<!-- checklist -->
- [ ] Watermark per resource group
- [ ] Shared auth lock aktif
