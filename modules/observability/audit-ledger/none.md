---
id: observability/audit-ledger/none
domain: observability
group: audit-ledger
title: "Audit Ledger: Tanpa Tabel Ledger Terpisah"
description: "Pemantauan status eksekusi cukup mengandalkan log terstruktur dan UI bawaan Orchestrator tanpa membangun tabel audit khusus di database."
order: 20
conflicts:
  - observability/audit-ledger/sync-status-only
  - observability/audit-ledger/full-audit-ledger
---

## Tanpa Tabel Audit Ledger Terpisah
Cocok untuk proyek ringan/MVP di mana histori run di UI Orchestrator dan structured JSON logs sudah memadai:
- Tetap wajib mencatat kolom `_ingested_at` pada tabel raw dan `_synced_at` pada tabel serving sesuai standar `_core`.
- Simpan log ringkasan run secara konsisten agar investigasi insiden tetap cepat meski tanpa tabel ledger SQL.

<!-- checklist -->
- [ ] Kolom _ingested_at dan _synced_at tetap tersedia sebagai jejak kesegaran minimum
- [ ] Log ringkasan setiap run mencatat status, durasi, dan jumlah baris secara konsisten
