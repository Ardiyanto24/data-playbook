---
id: orchestration/execution/hybrid-pushdown
domain: orchestration
group: execution
title: Hybrid Push-Down Execution
description: Task kontrol dan glue ringan berjalan di worker/container, sementara beban berat didelegasikan (push-down) ke engine DWH atau platform eksternal secara asinkron.
order: 12
conflicts:
  - orchestration/execution/in-process-worker
  - orchestration/execution/thin-orchestrator-containers
---

## Model Eksekusi: Hybrid Push-Down

Orchestrator menjalankan koordinasi ringan (trigger API, kompilasi SQL/dbt, pengecekan status), sedangkan pemrosesan data berat di-**push-down** sepenuhnya ke engine eksternal (DWH SQL seperti ClickHouse/BigQuery/Snowflake/PostgreSQL, platform EL seperti Airbyte, atau cluster Spark).

### Aturan Push-Down & Koordinasi Asinkron
- **Dilarang Menarik Data Besar ke Worker:** worker orchestrator tidak boleh menarik jutaan baris dari DWH ke Python hanya untuk agregasi atau join; tulis logika tersebut sebagai SQL push-down (`dbt`, SQLMesh, atau query engine native) atau Spark job yang di-submit.
- **Non-Blocking Job Polling:** saat memicu job eksternal (Airbyte sync, BigQuery job, Spark submit, dbt Cloud job), gunakan operator/sensor **deferrable / async** atau polling berinterval wajar dengan timeout agar worker slot tidak terblokir sia-sia.
- **Idempotency Token ke Engine Eksternal:** kirimkan label/tag/job ID deterministik (mis. `run_id`, `pipeline`, `logical_date`) ke query tag DWH atau request API engine eksternal agar biaya, query audit, dan retry dapat dilacak dan tidak menimbulkan eksekusi ganda.
- **Cancellation Propagation:** saat task di orchestrator di-timeout atau di-cancel manual oleh operator, handler `on_kill` / cleanup wajib membatalkan query/job yang masih berjalan di engine eksternal agar tidak menjadi *zombie query* yang membakar CPU/biaya.

### Anti-Pattern
- Menjalankan `SELECT *` ke DataFrame di worker orchestrator lalu mengunggah kembali hasil transformasi ke DWH yang sama.
- Memicu API eksternal secara *fire-and-forget* tanpa menunggu status akhir dan tanpa memeriksa hasil Quality Gate sebelum step downstream berjalan.

<!-- checklist -->
- [ ] Transformasi volume besar dieksekusi secara push-down di DWH/engine eksternal tanpa menarik dataset besar ke memori worker.
- [ ] Setiap trigger job eksternal mengirim tag/job ID deterministik dan menunggu status akhir secara non-blocking dengan timeout eksplisit.
- [ ] Pembatalan atau timeout pada task orchestrator mempropagasi cancel ke query/job di engine eksternal.
