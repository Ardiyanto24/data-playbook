---
id: ops/secrets/cloud-secret-manager
domain: ops
group: secrets
title: "Manajemen Secret: Cloud Secret Manager"
description: Pengelolaan rahasia terpusat melalui GCP Secret Manager, AWS Secrets Manager, atau Azure Key Vault dengan akses berbasis IAM, versioning, audit log, dan rotasi.
order: 21
conflicts:
  - ops/secrets/env-vps
  - ops/secrets/vault-infisical
---

## Manajemen Secret: Cloud Secret Manager

Seluruh kredensial produksi dan staging (password DWH/Serving, API key sumber, token webhook, `PII_SALT`) disimpan di layanan Secret Manager cloud (GCP Secret Manager / AWS Secrets Manager / Azure Key Vault).

### Aturan Wajib Cloud Secret Manager
- **Penamaan & Pemisahan Environment:** gunakan konvensi nama terstruktur per environment dan komponen (`<env>/<domain>/<secret_name>`, mis. `prod/ingestion/partner_api_key`, `prod/serving/pg_loader_password`, `prod/privacy/pii_salt`).
- **Akses IAM Granular per Secret:** setiap Service Account / IAM Role hanya boleh memiliki izin `secretAccessor` / `GetSecretValue` pada secret yang benar-benar dibutuhkan komponennya — misalnya `sa-warehouse` tidak boleh membaca secret API sumber maupun `PII_SALT` (pada mode strip-at-ingestion).
- **Injeksi Runtime Tanpa File Statis:**
  - Pada Cloud Run/ECS/Kubernetes (via External Secrets Operator atau CSI Driver), injeksikan secret langsung saat container start ke memory/tmpfs, bukan menulis file `.env` permanen ke disk maupun meng-copy ke image.
  - Pada orchestrator (Airflow/Dagster/Prefect), aktifkan **Cloud Secrets Backend** native sehingga task membaca koneksi langsung dari Secret Manager.
- **Versioning, Audit Log, & Rotasi:** aktifkan audit logging akses secret, gunakan pin versi atau alias `latest` terkontrol dengan rotasi berkala untuk kredensial DB/API, dan jaga riwayat versi lama selama masa transisi rotasi tanpa downtime.

<!-- checklist -->
- [ ] Seluruh secret staging dan produksi tersimpan di Cloud Secret Manager dengan konvensi nama `<env>/<domain>/<name>` dan akses IAM granular per komponen.
- [ ] Runtime container dan orchestrator mengambil secret langsung melalui integrasi runtime/Secrets Backend tanpa menyimpan file `.env.prod` statis di repositori atau image.
- [ ] Audit logging akses secret aktif dan prosedur rotasi kredensial terdokumentasi tanpa memutus pipeline yang berjalan.
