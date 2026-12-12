---
id: ops/cost/cost-cloud-finops
domain: ops
group: cost
title: "Guardrail Biaya & Storage Lifecycle: Cloud FinOps"
description: "Disiplin FinOps cloud untuk mencegah tagihan membengkak: guardrail query (maximum_bytes_billed, auto-suspend), lifecycle tiering Object Storage, query tagging, dan budget alert."
order: 41
conflicts:
  - ops/cost/cost-vps-resource
---

## Disiplin Biaya & Storage Lifecycle: Cloud FinOps

Pada platform Cloud Managed (BigQuery, Snowflake, S3/GCS, Cloud Run/ECS, Managed Orchestrator), kesalahan query kecil atau loop retry tak terkontrol dapat memicu lonjakan tagihan dalam hitungan jam. Seluruh pipeline wajib dilengkapi pagar pembatas biaya otomatis (*hard guardrails*).

### 1. Guardrail Komputasi DWH
- **BigQuery:**
  - Wajib aktifkan `require_partition_filter = true` pada seluruh tabel besar berpartisi tanggal.
  - Wajib pasang `maximum_bytes_billed` pada profil `dbt`/CI/BI/Ad-Hoc (dan quota project/user per hari) agar query salah tanpa filter langsung ditolak sebelum memindai terabyte data.
  - Dilarang `SELECT *` pada tabel lebar/columnar.
- **Snowflake:**
  - Pisahkan Virtual Warehouse berdasarkan workload (`WH_INGEST`, `WH_TRANSFORM`, `WH_BI`, `WH_ADHOC`) dengan ukuran terkecil yang memadai, `AUTO_SUSPEND = 60` detik, `AUTO_RESUME = TRUE`, dan `STATEMENT_TIMEOUT_IN_SECONDS`.
  - Pasang **Resource Monitor** dengan aksi `NOTIFY` (75%/90%) dan `SUSPEND` (100%) per bulan pada warehouse non-produksi/Ad-Hoc.
- **Query Attribution Tagging:** kirim tag/label standar (`env`, `pipeline`, `model`, `consumer`) pada setiap job query DWH agar biaya dapat diatribusi hingga level model/dashboard.

### 2. Storage Tiering & Lifecycle (S3 / GCS)
- Aktifkan aturan lifecycle otomatis pada bucket landing/lakehouse:
  - Hapus *incomplete multipart uploads* setelah `7 hari`.
  - Pindahkan file raw/arsip berusia `> 30–90 hari` ke kelas penyimpanan dingin (*Standard-IA / Nearline / Coldline / Glacier*) dan hapus sesuai masa retensi regulasi.
  - Pada Open Lakehouse (Iceberg/Delta), jadwalkan `expire_snapshots` dan `remove_orphan_files` mingguan agar file lama tidak terus ditagih.
- Kompresi wajib: simpan file landing dalam format kolumnar terkompresi (**Parquet + ZSTD/Snappy**) daripada JSON/CSV tak terkompresi.

### 3. Budget Alert & Anomaly Detection
- Konfigurasikan Cloud Billing Budget Alert bertingkat (`50%`, `80%`, `100%` forecast & actual) serta Cost Anomaly Detection yang mengirim notifikasi ke kanal tim Ops & Data Engineering.
- Nonaktifkan atau kecilkan otomatis environment `staging` dan schema `pr_*` yang sudah tidak aktif.

<!-- checklist -->
- [ ] Guardrail biaya query aktif di DWH (`maximum_bytes_billed` + partition filter BigQuery, atau `AUTO_SUSPEND` + Resource Monitor Snowflake) disertai query attribution tags.
- [ ] Bucket S3/GCS menggunakan format terkompresi (Parquet) dengan aturan lifecycle tiering, pembersihan multipart upload, dan snapshot expiration (bila Lakehouse).
- [ ] Cloud Billing Budget Alert (50%/80%/100%) dan Cost Anomaly Alert aktif serta lingkungan `staging`/ephemeral PR memiliki auto-cleanup.
