---
id: ops/hosting/cloud-managed-hybrid
domain: ops
group: hosting
title: "Infra Hosting: Cloud Managed / Hybrid"
description: Operasional berbasis layanan Cloud Managed (DWH serverless, Object Storage, Cloud Run/ECS Jobs, Managed DB/Orchestrator) dengan Infrastructure as Code dan IAM least privilege.
order: 11
conflicts:
  - ops/hosting/vps-docker-compose
  - ops/hosting/kubernetes-cluster
---

## Topologi Infrastruktur: Cloud Managed / Hybrid

Menggabungkan layanan Cloud Managed (BigQuery/Snowflake/ClickHouse Cloud, S3/GCS, Cloud SQL/RDS Serving, Cloud Run Jobs/ECS Tasks, dan Managed Orchestrator atau hybrid VPS).

### Aturan Wajib Cloud Managed & IaC
- **Infrastructure as Code (IaC) Wajib:** seluruh resource cloud (bucket, dataset/warehouse, IAM Service Account, VPC peering/Private Service Connect, Cloud Run/ECS job, Secret Manager, budget alert) wajib didefinisikan secara deklaratif di `ops/iac/` (Terraform / OpenTofu / Pulumi) — dilarang *ClickOps* manual di konsol produksi tanpa tercatat di IaC.
- **IAM Least Privilege per Komponen:** buat Service Account / IAM Role terpisah untuk setiap peran:
  - `sa-ingestor-<source>`: tulis hanya ke prefix landing miliknya.
  - `sa-warehouse-transform`: baca landing/raw, tulis hanya ke dataset/schema DWH transform.
  - `sa-serving-pusher`: baca Mart DWH, tulis hanya ke Serving Store.
  - `sa-ci-staging`: akses terbatas hanya pada environment staging & prefix `pr_*`.
- **Konektivitas Privat:** hubungkan compute job (Cloud Run/ECS/Orchestrator) ke Managed Serving DB (Cloud SQL/RDS) melalui **Private IP / VPC Connector / PrivateLink** dengan SSL/TLS wajib (`sslmode=require`), bukan membuka firewall publik `0.0.0.0/0`.
- **OIDC untuk CI/CD:** autentikasi GitHub Actions ke cloud wajib memakai **OIDC Workload Identity Federation** (token berumur pendek), bukan static access key jangka panjang.
- **Resource Tagging Wajib:** beri label/tag standar (`env`, `domain`, `component`, `owner`) pada seluruh resource cloud agar biaya dan kepemilikan dapat ditelusuri.

<!-- checklist -->
- [ ] Seluruh resource cloud utama didefinisikan di `ops/iac/` dengan tag standar (`env`, `domain`, `component`, `owner`) dan dipisah antara `staging` vs `prod`.
- [ ] Setiap layanan pipeline memakai IAM Role / Service Account least privilege terpisah dan CI/CD menggunakan OIDC tanpa static key jangka panjang.
- [ ] Koneksi ke Managed Serving DB dan DWH menggunakan jaringan privat (VPC/PrivateLink) + TLS wajib tanpa ekspos IP publik terbuka.
