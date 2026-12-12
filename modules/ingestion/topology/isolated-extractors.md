---
id: ingestion/topology/isolated-extractors
domain: ingestion
group: topology
title: Isolated Per-Source / Per-Group Extractors
description: Micro-app & container terpisah per sumber atau kelompok jadwal dengan Dockerfile, dependency, dan resource limit independen yang dikoordinasi 1 Orchestrator
order: 22
provides:
  - ingest:per-resource-dispatch
conflicts:
  - ingestion/topology/single-app
  - ingestion/topology/modular-monolith
---

<!-- target: ingestion -->
## Topologi Ingestion: Isolated Per-Source / Per-Group Extractors

Setiap sumber (atau kelompok jadwal berkarakteristik khusus) dibangun sebagai aplikasi dan container image independen (**1 micro-app = 1 sumber/unit domain**), dikoordinasi oleh 1 Orchestrator:

1. **Batas Micro-App & Shared SDK Ringan:**
   - Setiap extractor memiliki folder sendiri di bawah `ingestion/extractors/<extractor_name>/` lengkap dengan `pyproject.toml` + lockfile, `Dockerfile`, `src/`, `tests/`, dan `.env.example`.
   - Utilitas inti yang benar-benar universal (structured JSON logger, audit metadata helper, watermark client, shared rate-limit/auth lock client) boleh diekstrak ke paket internal tipis `ingestion/shared/` yang di-versioning. **Dilarang** memasukkan logika spesifik sumber ke `shared/`.
   - **Dilarang** mengimpor kode secara langsung antar-folder `extractors/<A>` dan `extractors/<B>`.

2. **Kontrak CLI & Exit Code Seragam:**
   - Meskipun dependency dan bahasa/library tiap extractor dapat berbeda, setiap container wajib mematuhi kontrak entrypoint CLI seragam:
     - Menerima argumen standar: `--group <resource_group> --start-at <iso_utc> --end-at <iso_utc>` (dan opsional `--dry-run`).
     - Menulis structured JSON log ke `stdout` dengan field metrik standar `_core`.
     - Mengembalikan exit code `0` (sukses), `1` (error umum/transient yang boleh di-retry), atau exit code khusus untuk error non-retryable (mis. `2` untuk schema/config error).

3. **Isolasi Dependency & Failure Blast Radius:**
   - Kegagalan runtime, OOM, atau pembaruan SDK pada satu extractor **tidak boleh** memengaruhi build maupun jadwal eksekusi extractor lain.
   - Setiap extractor hanya boleh menerima environment variable dan secret milik sumbernya sendiri (*least privilege*).

<!-- checklist -->
- [ ] Setiap extractor berada di direktori terpisah (`ingestion/extractors/<name>/`) dengan `Dockerfile`, dependency lockfile, test suite, dan `.env.example` independen
- [ ] Tidak ada impor langsung antar-extractor; utilitas lintas-extractor hanya berasal dari paket `ingestion/shared/` yang tipis
- [ ] Semua container extractor mematuhi kontrak CLI seragam (`--group`, `--start-at`, `--end-at`), structured log standar, dan exit code deterministik

<!-- target: orchestration -->
## Orkestrasi Isolated Extractors

1. **Eksekusi Berbasis Container / Pod Terpisah:**
   - Orchestrator **dilarang** mengimpor kode Python extractor secara langsung ke dalam proses worker Orchestrator.
   - Panggil setiap extractor melalui eksekusi container terisolasi (`DockerOperator`, `KubernetesPodOperator`, Cloud Run Job, ECS Task, atau Dagster/Kestra container runner) menggunakan image tag berversi eksplisit (bukan `:latest`).
2. **Parameterisasi & Isolasi Kredensial per Task:**
   - Kirimkan jendela waktu deterministik (`start_at`, `end_at`, `batch_id`) dan `--group` sebagai argumen container pada setiap run.
   - Injeksikan hanya secret yang dibutuhkan oleh extractor terkait ke container task tersebut, serta tetapkan `execution_timeout` dan resource pool sesuai kapasitas sistem sumber.

<!-- checklist -->
- [ ] Orchestrator menjalankan tiap extractor di container/pod terpisah (tanpa import kode extractor di proses Orchestrator) dengan image tag ter-pin
- [ ] Setiap task mengirim parameter window deterministik (`start_at`, `end_at`, `batch_id`) dan hanya menginjeksi secret milik extractor tersebut

<!-- target: git -->
## Struktur Repo & Path-Based CI untuk Isolated Extractors

1. **Struktur Monorepo & Scoped Build:**
   - Organisasikan extractor di `ingestion/extractors/<name>/` dan paket bersama di `ingestion/shared/`.
   - Pipeline CI wajib menggunakan **path-based filter**: perubahan pada `ingestion/extractors/erp-db/**` hanya membangun, menguji, dan memublikasikan image `erp-db`, sedangkan perubahan pada `ingestion/shared/**` memicu matriks uji seluruh extractor yang bergantung padanya.
2. **Tagging & Release Independen:**
   - Setiap container image extractor diberi tag berversi unik dan immutable (mis. `ingestor-<name>:<semver>-<git_sha>`), sehingga rollback satu extractor tidak memaksa rollback extractor lainnya.

<!-- checklist -->
- [ ] CI menggunakan path-based trigger per `ingestion/extractors/<name>/` dan menguji seluruh dependent extractor saat `ingestion/shared/` berubah
- [ ] Setiap image extractor dipublikasikan dengan tag versi immutable per unit untuk mendukung rollback independen

<!-- target: ops -->
## Operasional & Resource Limit: Isolated Extractors

1. **Resource Limit & Container Hygiene per Extractor:**
   - Setiap extractor wajib memiliki batas CPU (`cpus`) dan memori (`mem_limit`) tersendiri sesuai profil volume sumbernya agar lonjakan beban satu extractor tidak memengaruhi host atau extractor lain.
   - Setiap `Dockerfile` extractor wajib memakai multi-stage build, non-root user, dan base image dengan digest/versi ter-pin.
2. **Isolasi Secret & Cleanup Container:**
   - Pisahkan file/secret scope per extractor (satu extractor tidak pernah bisa membaca kredensial sumber lain).
   - Pastikan container ephemeral dihapus otomatis setelah selesai (`auto_remove=True` / `ttlSecondsAfterFinished`) sambil mengirim log ke sistem logging terpusat agar log tetap dapat diaudit setelah container hilang.

<!-- checklist -->
- [ ] Setiap extractor memiliki batas `cpus`/`mem_limit` dan scope secret terpisah serta `Dockerfile` multi-stage non-root berversi ter-pin
- [ ] Container job ephemeral dibersihkan otomatis pasca-eksekusi dengan log tetap tersimpan di sistem logging terpusat
