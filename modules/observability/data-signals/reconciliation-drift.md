---
id: observability/data-signals/reconciliation-drift
domain: observability
group: data-signals
title: "Data Signal: Cross-Layer Reconciliation Drift (Source <-> DWH <-> Serving)"
description: "Pemantauan berkelanjutan atas selisih jumlah baris dan total agregat metrik kunci antar-lapisan untuk mendeteksi data hilang atau terduplikasi."
order: 32
---

## Pemantauan Reconciliation Drift Lintas Lapisan
Memastikan angka yang dilihat pengguna akhir di Serving selalu selaras dengan sumber kebenaran:
- **Checkpoint Rekonsiliasi Terukur:** ukur dan catat selisih (`abs_diff` & `pct_diff`) untuk jumlah baris (`COUNT(*)`) serta metrik finansial/kuantitas kunci (`SUM(amount)`) antara:
  - Raw/Landing vs Silver/Mart DWH (menangkap bug filter/fan-out transformasi).
  - Mart DWH vs Tabel Serving (menangkap bug loader, partial swap, atau ghost records).
- **Toleransi Eksplisit:** tabel finansial wajib memakai toleransi `0`; tabel non-finansial/event mengikuti ambang di `OBSERVABILITY_SPEC.md`.

<!-- checklist -->
- [ ] Sinyal rekonsiliasi membandingkan jumlah baris dan total metrik kunci antar Raw, Mart DWH, dan Serving
- [ ] Selisih di atas toleransi OBSERVABILITY_SPEC.md langsung menandai status drift dan memicu alert
