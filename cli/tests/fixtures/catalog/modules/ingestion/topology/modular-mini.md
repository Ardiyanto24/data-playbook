---
id: ingestion/topology/modular-mini
domain: ingestion
group: topology
title: Modular Mini
description: Modul per sumber
order: 21
provides:
  - ingest:per-resource-dispatch
conflicts:
  - ingestion/topology/single-mini
---

## Topologi Modular
Isolasi per sumber.

<!-- checklist -->
- [ ] Tidak ada cross-import antar sumber
- [ ] Entrypoint CLI per grup
