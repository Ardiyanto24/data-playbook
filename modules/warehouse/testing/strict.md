---
id: warehouse/testing/strict
domain: warehouse
group: testing
title: "Testing Warehouse Ketat (Production Critical)"
description: "Cakupan penuh testing standar ditambah uji kesetaraan incremental vs full-refresh, uji isolasi tenant, dan regression snapshot mart di CI."
order: 92
conflicts:
  - warehouse/testing/light
  - warehouse/testing/standard
---

<!-- target: warehouse -->
## Strategi Testing Warehouse Ketat (Production Critical)
Untuk DWH analitik kritis, keuangan, atau multi-tenant di mana pergeseran angka sekecil apa pun tidak dapat ditoleransi:
- **Semua Cakupan Standar:** SQL lint, compile, dan SQL unit test penuh untuk seluruh aturan bisnis dan SCD.
- **Uji Kesetaraan Incremental vs Full-Refresh:** setiap model `incremental` wajib diuji dengan skenario data *late-arriving* dan *update mundur*, lalu diverifikasi bahwa hasil eksekusi incremental 100% identik dengan hasil `--full-refresh`.
- **Uji Isolasi Multi-Tenant (bila multi-tenant aktif):** pastikan `JOIN` antar-tabel menyertakan `tenant_id` dengan skenario dua tenant yang memiliki ID sumber sama namun tidak saling bocor.
- **Regression & Diff Check Mart:** bandingkan angka agregat utama (row count, sum nominal, distribusi status) antara versi `main` dan branch PR sebelum perubahan mart digabungkan.

<!-- checklist -->
- [ ] Model incremental teruji menghasilkan output identik dengan full-refresh termasuk late-arriving data
- [ ] Uji isolasi tenant memverifikasi nol kebocoran baris saat ID sumber antar-tenant bertabrakan
- [ ] Regression diff angka mart dibandingkan terhadap baseline sebelum merge perubahan besar

<!-- target: git -->
## Gerbang CI Testing Warehouse (Ketat)
- Wajib menjalankan SQL unit test, uji kesetaraan incremental, dan regression diff check (Slim CI / ephemeral schema atau dataset uji terkurasi) sebagai status check pemblokir merge.

<!-- checklist -->
- [ ] CI memblokir merge bila SQL unit test, parity incremental, atau regression check gagal
- [ ] Perubahan angka historis mart yang disengaja wajib didokumentasikan pada deskripsi PR
