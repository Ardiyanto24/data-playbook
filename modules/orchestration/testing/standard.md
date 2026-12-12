---
id: orchestration/testing/standard
domain: orchestration
group: testing
title: "Testing Orchestration Standar (Produksi)"
description: "DAG integrity test ditambah verifikasi otomatis kebijakan wajib (catchup=False, execution_timeout, pool, max_active_runs) dan unit test branching/sensor."
order: 81
conflicts:
  - orchestration/testing/light
  - orchestration/testing/strict
---

<!-- target: orchestration -->
## Strategi Testing Orchestration Standar (Produksi)
Menegakkan standar operasional orkestrasi secara otomatis lewat test kode sehingga tidak bergantung pada ingatan review manual:
- **Policy Enforcement Tests:** tulis test yang menginspeksi properti seluruh DAG/Asset/Flow dan gagal bila ada pipeline yang melanggar kebijakan inti:
  - `catchup` tidak bernilai `False` (kecuali dikecualikan eksplisit).
  - Task tidak memiliki `execution_timeout` atau `retries` yang wajar.
  - `max_active_runs` tidak dibatasi atau task sumber API/OLTP tidak menetapkan `pool`/concurrency limit.
  - Sensor masih memakai mode `poke` blocking alih-alih `reschedule`/deferrable.
- **Unit Test Logic Orkestrasi:** uji fungsi helper window tanggal (`start_at`/`end_at` deterministik), branching kondisional, dan parsing parameter backfill.

<!-- checklist -->
- [ ] Policy test otomatis memverifikasi catchup=False, execution_timeout, pool, dan mode sensor non-blocking
- [ ] Unit test memverifikasi perhitungan window tanggal deterministik dan logika branching/backfill

<!-- target: git -->
## Gerbang CI Testing Orchestration (Standar)
- Jalankan DAG integrity test, policy enforcement test, dan unit test orkestrasi pada setiap PR yang menyentuh `orchestration/`.

<!-- checklist -->
- [ ] CI PR memblokir merge bila DAG gagal parse atau melanggar policy timeout/pool/catchup
- [ ] Perubahan pada definisi jadwal atau dependency terverifikasi lewat test otomatis di CI
