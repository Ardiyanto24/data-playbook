---
id: ingestion/topology/modular-monolith
domain: ingestion
group: topology
title: Modular Monolith (Plugin App)
description: Satu image/aplikasi ingestion dengan isolasi ketat per modul sumber, kontrak seragam, larangan cross-import, dan CLI dispatch per resource group
order: 21
provides:
  - ingest:per-resource-dispatch
conflicts:
  - ingestion/topology/single-app
  - ingestion/topology/isolated-extractors
---

## Topologi Ingestion: Modular Monolith (Plugin App)

Satu aplikasi/image Docker utama melayani seluruh sumber, namun setiap sumber dan kelompok endpoint diisolasi secara ketat di level kode dan eksekusi:

1. **Struktur Modul & Larangan Cross-Import:**
   - Pisahkan utilitas bersama (`core/`) dari modul spesifik sumber (`sources/<source_name>/`):
     ```text
     ingestion/
       src/
         core/              # http client, db loader, watermark store, logging, rate limiter
         sources/
           erp_db/
             __init__.py
             groups.py      # definisi resource_group (mis. transactions, master)
             extractors.py
             schemas.py
           marketplace_api/
             __init__.py
             groups.py      # mis. orders, products, settlements
             extractors.py
             schemas.py
         registry.py        # pendaftaran deklaratif source -> resource_group
         cli.py             # entrypoint dispatch per (source, group)
     ```
   - **Larangan keras cross-import:** modul di dalam `sources/<A>/` **dilarang** mengimpor kode dari `sources/<B>/`. Logika bersama yang sah (retry, auth lock, writer, audit columns) wajib berada di `core/`.

2. **Kontrak Seragam & Per-Resource CLI Dispatch:**
   - Setiap modul sumber wajib mengimplementasikan kontrak antarmuka seragam (`extract(window, state) -> Iterator[Batch]`, `validate(batch)`, `load(batch)`).
   - Sediakan satu entrypoint CLI deterministik yang mendukung dispatch granular untuk Orchestrator:
     ```bash
     ingest run --source <source_name> --group <resource_group> --start-at <iso_utc> --end-at <iso_utc>
     ```
   - Pastikan proses CLI hanya mengimpor modul sumber yang diminta (*lazy import* melalui registry) agar startup cepat dan error dependency di sumber lain tidak meruntuhkan eksekusi sumber yang aktif.

3. **Isolasi Konfigurasi, State & Resource:**
   - Validasi environment variable bersifat **scoped per sumber aktif**: menjalankan `--source erp_db` **tidak boleh** gagal hanya karena kredensial `marketplace_api` tidak diinjeksi ke container/task tersebut.
   - Setiap invokasi CLI berjalan sebagai proses OS terpisah dengan memori terisolasi dan state/watermark terpisah berdasarkan `(source, resource_group)`.
   - Sediakan command `ingest list` untuk menampilkan daftar `(source, resource_group)` yang terdaftar agar Orchestrator dan CI dapat memverifikasi target dispatch yang valid.

<!-- checklist -->
- [ ] Setiap sumber berada di folder `sources/<name>/` terisolasi dengan kontrak seragam (`extract`/`validate`/`load`) dan tanpa cross-import antar-sumber
- [ ] Entrypoint CLI mendukung dispatch per `(source, resource_group)` dengan lazy import dan validasi env yang scoped pada sumber yang dijalankan
- [ ] Tersedia command inspeksi/registry (`ingest list`) agar daftar `(source, resource_group)` sinkron antara kode ingestion dan Orchestrator
