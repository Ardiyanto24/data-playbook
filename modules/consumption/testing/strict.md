---
id: consumption/testing/strict
domain: consumption
group: testing
title: "Testing Consumption Ketat (Production Critical)"
description: "Cakupan penuh testing standar ditambah uji negatif isolasi RLS multi-tenant, verifikasi EXPLAIN ANALYZE jalur panas Serving, dan backward-compatibility test."
order: 52
conflicts:
  - consumption/testing/light
  - consumption/testing/standard
---

<!-- target: consumption -->
## Strategi Testing Consumption Ketat (Production Critical)
Wajib untuk proyek multi-tenant, embedded analytics, atau Data API ber-SLA ketat:
- **Semua Cakupan Standar:** contract test OpenAPI/view dan uji negatif role read-only & timeout.
- **Uji Negatif Isolasi RLS & Tenant:** jalankan permintaan sebagai Tenant A yang mencoba membaca/memfilter `tenant_id` milik Tenant B (baik via parameter API maupun koneksi Postgres RLS) dan pastikan hasilnya **0 baris** atau `403 Forbidden`.
- **Verifikasi `EXPLAIN (ANALYZE, BUFFERS)` Jalur Panas:** jalankan rencana eksekusi query terhadap pola filter/sort utama App & BI pada data sampel terukur; pastikan memanfaatkan index (hindari `Seq Scan` penuh pada tabel besar) dan memenuhi target latency.
- **Backward-Compatibility View/API Test:** pastikan klien versi lama (`v1`) tetap lulus tanpa error saat penambahan kolom/field baru dilakukan.

<!-- checklist -->
- [ ] Uji negatif RLS/tenant memverifikasi nol kebocoran data lintas tenant pada DB maupun Data API
- [ ] Query jalur panas App dan BI diverifikasi memakai index lewat EXPLAIN ANALYZE
- [ ] Test backward-compatibility memastikan konsumen versi lama tetap berjalan saat skema berkembang

<!-- target: git -->
## Gerbang CI Testing Consumption (Ketat)
- Wajib menjalankan contract diff, uji negatif role & RLS multi-tenant, serta cek query plan jalur kritis sebagai status check wajib di CI.

<!-- checklist -->
- [ ] CI memblokir merge bila uji negatif RLS, contract diff, atau backward-compatibility gagal
- [ ] Penambahan query analitik baru di Data API disertai bukti EXPLAIN ANALYZE di PR
