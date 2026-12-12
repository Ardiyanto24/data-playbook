---
id: orchestration/testing/strict
domain: orchestration
group: testing
title: "Testing Orchestration Ketat (Production Critical)"
description: "Cakupan penuh testing standar ditambah uji circuit breaker (push_serving diblokir saat quality_gate gagal) dan dry-run backfill/staging end-to-end."
order: 82
conflicts:
  - orchestration/testing/light
  - orchestration/testing/standard
---

<!-- target: orchestration -->
## Strategi Testing Orchestration Ketat (Production Critical)
Memastikan rantai end-to-end tidak pernah mendorong data rusak ke Serving dan siap di-backfill dengan aman:
- **Semua Cakupan Standar:** DAG integrity test, policy enforcement test, dan unit test window/branching.
- **Uji Circuit Breaker Quality Gate:** tulis test graf/eksekusi mock yang menyimulasikan kegagalan pada task `quality_gate` (uji data DWH) dan memverifikasi bahwa task `push_serving` **tidak pernah dieksekusi** (status `upstream_failed`/`skipped`) serta hook alert terpanggil.
- **Dry-Run Backfill & Staging E2E:** uji eksekusi end-to-end dengan rentang tanggal historis sintetis (mis. 3 hari berturut-turut) di environment staging/lokal untuk memverifikasi propagasi `run_id`, urutan dependency, dan idempotency seluruh rantai.

<!-- checklist -->
- [ ] Test circuit breaker membuktikan push_serving diblokir dan alert terpicu saat quality_gate gagal
- [ ] Dry-run backfill multi-hari teruji end-to-end dengan propagasi parameter window yang deterministik

<!-- target: git -->
## Gerbang CI Testing Orchestration (Ketat)
- Wajib menjalankan DAG integrity, policy test, dan uji circuit breaker sebagai status check wajib di CI, ditambah verifikasi dry-run pada staging sebelum rilis perubahan dependency besar.

<!-- checklist -->
- [ ] CI memblokir merge bila uji circuit breaker, policy test, atau DAG integrity gagal
- [ ] Perubahan urutan dependency kritis diverifikasi lewat dry-run staging sebelum deploy produksi
