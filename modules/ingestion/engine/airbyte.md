---
id: ingestion/engine/airbyte
domain: ingestion
group: engine
title: Airbyte
description: Integrasi konektor Airbyte (Self-Hosted atau Cloud) dengan konfigurasi declaratif/IaC, sync mode idempoten, dan tata kelola operasional
order: 13
provides:
  - ingest:platform
  - ingest:cdc-capable
---

<!-- target: ingestion -->
## Engine Ingestion: Airbyte (Konfigurasi Konektor & Sync)

Gunakan Airbyte secara terkendali sebagai konfigurasi-as-code agar tidak terjadi *click-ops drift* antar-environment:

1. **Declarative Configuration (Anti Click-Ops):**
   - Seluruh definisi Source, Destination, dan Connection (daftar stream, sync mode, cursor field, primary key, namespace) wajib dikelola secara deklaratif di Git (via **Terraform Airbyte Provider**, `octavia`/API manifest, atau Custom Connector YAML untuk Connector Builder).
   - **Dilarang** mengubah konfigurasi stream produksi secara manual lewat UI tanpa menyinkronkannya kembali ke manifest di repositori.
   - Pin versi image setiap konektor (`source-*`, `destination-*`) secara eksplisit; **dilarang** memakai tag `:latest` di produksi.

2. **Pemilihan Sync Mode & Pemetaan Kolom Audit:**
   - Tetapkan sync mode per stream secara eksplisit sesuai pola penarikan:
     - `Incremental | Append + Deduped` atau `Incremental | Append` (dengan dedup di DWH) disertai `cursor_field` dan `primary_key` yang valid.
     - `Full Refresh | Overwrite` hanya untuk tabel referensi/dimensi kecil.
   - Petakan kolom metadata bawaan Airbyte (`_airbyte_extracted_at`, `_airbyte_raw_id`, `_airbyte_meta`) pada lapisan raw/staging agar tetap memenuhi standar audit `_ingested_at` (UTC) dan pelacakan lineage.
   - Hindari membiarkan seluruh stream aktif secara default; pilih secara eksplisit hanya stream dan kolom yang dibutuhkan untuk menekan biaya transfer dan permukaan data sensitif.

3. **Penanganan Schema Change & Integrasi Orchestrator:**
   - Konfigurasikan opsi `Non-breaking schema updates` dan `Breaking schema updates` di Airbyte Connection agar cocok dengan kebijakan schema drift proyek (mis. `propagate_columns` untuk auto-evolve atau `disable_connection` + alert untuk strict-fail-fast).
   - Bila proyek menggunakan Orchestrator eksternal (Airflow/Dagster/Prefect/Kestra), set jadwal Airbyte Connection ke **Manual** dan picu sync lewat API/operator Orchestrator agar urutan `ingest -> transform -> test -> serve` deterministik (dilarang jadwal ganda).

<!-- checklist -->
- [ ] Definisi Source, Destination, Connection, dan daftar stream Airbyte dikelola deklaratif di Git dengan versi konektor yang di-pin (anti `:latest` & anti click-ops)
- [ ] Setiap stream menetapkan sync mode, `cursor_field`, dan `primary_key` eksplisit serta metadata `_airbyte_extracted_at` dipetakan ke standar audit raw
- [ ] Kebijakan schema change di Connection selaras dengan schema drift proyek, dan pemicu sync diset Manual bila dikendalikan Orchestrator eksternal

<!-- target: ops -->
## Operasional & Resource Guardrail: Airbyte

1. **Isolasi Environment & Secret:**
   - Pisahkan workspace/instance Airbyte `staging` dan `prod`; kredensial konektor produksi dilarang dibagikan ke workspace pengembangan.
   - Rotasi API token dan kredensial konektor secara berkala serta simpan di secret manager proyek (bukan di state Terraform plaintext tanpa enkripsi).
2. **Alokasi Resource & Kebersihan Disk (Self-Hosted):**
   - Tetapkan batas CPU/RAM per job worker (`JOB_MAIN_CONTAINER_MEMORY_LIMIT`, `MAX_SYNC_WORKERS`) agar satu sync besar tidak memicu OOM-killer pada node VPS/K8s.
   - Aktifkan retensi log dan pembersihan workspace temporer Airbyte (`TEMPORAL_HISTORY_RETENTION_IN_DAYS`, pembersihan `/tmp/workspace`) serta backup rutin database internal Airbyte agar konfigurasi dan state cursor tidak hilang.
3. **Monitoring & Alerting:**
   - Aktifkan webhook notifikasi Airbyte untuk kegagalan sync, schema breaking change, dan sync yang melebihi batas durasi normal ke kanal alerting tim.

<!-- checklist -->
- [ ] Batas memori/konkurensi job worker Airbyte dikonfigurasi eksplisit beserta retensi log & pembersihan workspace temporer
- [ ] Database internal Airbyte masuk jadwal backup rutin dan webhook alerting aktif untuk kegagalan sync serta schema breaking change
