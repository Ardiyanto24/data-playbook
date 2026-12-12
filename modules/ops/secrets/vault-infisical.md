---
id: ops/secrets/vault-infisical
domain: ops
group: secrets
title: "Manajemen Secret: Vault / Infisical / Doppler"
description: Pengelolaan secret cloud-agnostic berbasis HashiCorp Vault, Infisical, atau Doppler dengan machine identity, secret injection per environment, dan audit trail terpusat.
order: 22
conflicts:
  - ops/secrets/env-vps
  - ops/secrets/cloud-secret-manager
---

## Manajemen Secret: Vault / Infisical / Doppler

Cocok untuk arsitektur hybrid (VPS + Cloud) atau multi-cloud yang membutuhkan satu pusat pengelolaan rahasia terpadu, versi secret, dan audit trail lintas-environment.

### Aturan Wajib Vault / Infisical / Doppler
- **Struktur Proyek & Environment:** pisahkan project/folder secara tegas antara `dev`, `staging`, dan `prod`, serta kelompokkan path berdasarkan domain (`/ingestion`, `/warehouse`, `/serving`, `/orchestration`, `/privacy`).
- **Machine Identity / AppRole Least Privilege:** setiap service atau host produksi mengautentikasi diri ke Vault/Infisical menggunakan **Machine Identity / Universal Auth / AppRole / K8s Auth** yang hanya diberi izin `read` pada path secret miliknya (dilarang menggunakan root token atau personal token developer di server/CI).
- **Injeksi Langsung ke Proses / Memory:** gunakan CLI injector (`infisical run -- ...`, `doppler run -- ...`) atau Vault Agent / External Secrets Operator agar rahasia disuntikkan langsung ke memori/tmpfs proses tanpa menuliskan file `.env` plain-text persisten ke disk VPS.
- **High Availability & Fallback Aman:** untuk Vault/Infisical self-hosted, wajib aktifkan TLS, backup terenkripsi storage backend + unseal/recovery keys terpisah, serta pantau kesehatan layanan agar tidak menjadi *single point of failure* saat pipeline terjadwal boot.
- **Audit Log & Revokasi Cepat:** aktifkan audit log pada setiap pembacaan/perubahan secret sehingga kompromi token dapat segera dicabut (*revoke*) dan dirotasi dalam hitungan menit.

<!-- checklist -->
- [ ] Secret terorganisasi per environment (`dev`/`staging`/`prod`) dan path domain, diakses melalui Machine Identity/AppRole read-only (nol root/personal token di produksi).
- [ ] Rahasia disuntikkan ke runtime proses melalui injector/Agent/ESO tanpa meninggalkan file `.env` plain-text persisten di disk host.
- [ ] Audit log aktif dan (bila self-hosted) layanan secret manager dilindungi TLS serta backup terenkripsi dengan recovery keys terpisah.
