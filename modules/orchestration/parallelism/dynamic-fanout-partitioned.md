---
id: orchestration/parallelism/dynamic-fanout-partitioned
domain: orchestration
group: parallelism
title: Dynamic Fan-Out & Partitioned Backfill
description: Eksekusi paralel dinamis per partisi tanggal, tenant, atau sumber (dynamic task mapping / partitioned runs) dengan batas concurrency dan pool yang terkontrol.
order: 51
conflicts:
  - orchestration/parallelism/sequential-simple
  - orchestration/engine/lightweight-scheduler
---

## Pola Parallelism & Backfill: Dynamic Fan-Out & Partitioned

Pipeline melakukan fan-out dinamis berdasarkan daftar partisi tanggal, tenant, toko, atau endpoint group (mis. Airflow Dynamic Task Mapping `.expand()`, Dagster Dynamic/Multi Partitions, Prefect `.map()`, Kestra `ForEach`).

### Aturan Guardrail Fan-Out & Backfill Paralel
- **Wajib Cap Konkurensi (`max_active_tis_per_dag` / `concurrencyLimit`):** dilarang melakukan fan-out tanpa batas atas (*unbounded fan-out*). Setiap fan-out wajib dibatasi maksimum task aktif serentak + dialokasikan ke resource pool sumber agar tidak menjatuhkan API eksternal, OLTP read-replica, maupun metadata DB orchestrator.
- **Batasi Jumlah Item Fan-Out:** jaga jumlah mapped task per run tetap wajar (mis. `<= 100` unit per run). Bila terdapat ribuan entitas kecil (mis. 5.000 tenant), kelompokkan ke dalam *micro-batch* (mis. 50 batch berisi 100 tenant) agar overhead scheduling tidak mendominasi waktu eksekusi.
- **Partisi Deterministik & Idempoten:** setiap cabang fan-out wajib menulis ke partisi/prefix terisolasi (mis. `dt=YYYY-MM-DD/tenant_id=...` atau staging table ber-suffix unik per partisi) agar tidak terjadi *race condition* atau lock contention saat menulis paralel ke target yang sama.
- **Partial Failure & Selective Re-run:** kegagalan pada 1 partisi/tenant hanya menggagalkan cabang tersebut (tidak membatalkan partisi lain yang sukses), dan operator dapat melakukan retry/backfill hanya pada partisi yang gagal tanpa mengulang seluruh batch.
- **Backfill Rate-Limiting:** selalu tentukan `max_partitions_per_run` atau batas backfill paralel agar eksekusi historis tidak menyabotase jadwal *near real-time* yang sedang berjalan (prioritaskan *priority weight* lebih tinggi untuk jadwal rutin dibandingkan backfill).

<!-- checklist -->
- [ ] Setiap dynamic fan-out memiliki batas maksimum task paralel eksplisit dan terikat pada resource pool sistem sumber.
- [ ] Setiap cabang paralel menulis ke partisi/prefix terisolasi sehingga bebas dari race condition dan aman di-retry parsial.
- [ ] Eksekusi backfill memiliki batas paralelisme dan prioritas lebih rendah dibanding pipeline operasional rutin.
