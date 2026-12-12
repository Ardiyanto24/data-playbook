---
id: ops/secrets/env-vps
domain: ops
group: secrets
title: "Manajemen Secret: .env Terkunci & GitHub Secrets (VPS)"
description: "Pengelolaan rahasia pragmatis untuk VPS: template .env.example di Git, GitHub Environment Secrets untuk CI/CD, serta file .env.prod chmod 600 atau Docker Secrets di server."
order: 20
conflicts:
  - ops/secrets/cloud-secret-manager
  - ops/secrets/vault-infisical
---

## Manajemen Secret: `.env` Terkunci & GitHub Environment Secrets (VPS)

Model ringan namun disiplin untuk infrastruktur VPS tanpa biaya layanan secret manager eksternal.

### Aturan Wajib Pengelolaan Secret di VPS
- **Kontrak Variabel di `.env.example`:** simpan daftar seluruh nama environment variable beserta keterangan format/contoh dummy aman di `ops/.env.example` (dan `.env.example` di root bila perlu). File `.env`, `.env.local`, `.env.staging`, dan `.env.prod` wajib terdaftar di `.gitignore`.
- **Izin File Ketat di Server:** di host VPS, simpan file secret pada path khusus di luar direktori web/publik (mis. `/etc/data-platform/.env.prod` atau `/srv/secrets/.env.prod`) dengan kepemilikan user deploy saja dan permission **`chmod 600`**. Untuk nilai ekstra sensitif (`PII_SALT`, DB master password), utamakan **Docker Secrets** (`secrets:` file mount ke `/run/secrets/...`) agar tidak mudah terlihat di `docker inspect`.
- **GitHub Environment Secrets Terpisah:** pisahkan Environment `staging` dan `production` di GitHub Actions (dengan *required reviewers* pada environment `production` bila multi-role) untuk menyimpan SSH deploy key, registry token, dan secret CI.
- **Fail-Fast saat Startup:** setiap aplikasi/skrip pipeline wajib memvalidasi keberadaan seluruh secret wajib saat boot (mis. via Pydantic `BaseSettings`) dan langsung berhenti dengan pesan jelas (menyebut nama variabel saja, bukan nilainya) jika ada yang kosong.
- **Rotasi & Audit Manual Terjadwal:** simpan salinan terenkripsi darurat (mis. di Password Manager tim — bukan chat/email) dan catat tanggal rotasi terakhir untuk kunci API, DB password, serta `PII_SALT`.

<!-- checklist -->
- [ ] Seluruh nama variabel terdokumentasi di `.env.example` tanpa nilai asli, dan semua file `.env*` nyata diblokir oleh `.gitignore`.
- [ ] File `.env.prod` di VPS memiliki izin `chmod 600` (atau memakai Docker Secrets `/run/secrets/`) serta dipisah antara `staging` dan `prod`.
- [ ] Aplikasi/pipeline melakukan validasi fail-fast terhadap secret wajib saat startup tanpa pernah mencetak nilai secret ke log.
