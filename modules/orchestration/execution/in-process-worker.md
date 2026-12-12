---
id: orchestration/execution/in-process-worker
domain: orchestration
group: execution
title: In-Process Worker Execution
description: Eksekusi task compute ringan langsung di dalam proses worker orchestrator untuk stack sederhana/MVP dengan isolasi memori dan disiplin dependency.
order: 10
conflicts:
  - orchestration/execution/thin-orchestrator-containers
  - orchestration/execution/hybrid-pushdown
---

## Model Eksekusi: In-Process Worker

Seluruh task ringan (extract API/DB kecil, load, SQL runner, push ringan) dieksekusi langsung di proses worker orchestrator atau subprocess lokal dalam runtime yang sama. Model ini cocok untuk proyek ringan/MVP dengan kebutuhan operasional minimal.

### Aturan Eksekusi & Batas Aman
- **Isolasi Logic dari Definisi Pipeline:** pisahkan kode bisnis/pipeline ke paket/modul terpisah (`ingestion/`, `serving/`) dan panggil dari dalam body task — jangan tulis ratusan baris logic extract/transform langsung di file definisi DAG/Flow.
- **Disiplin Memori & Streaming:** karena seluruh task berbagi RAM dengan worker orchestrator, dilarang memuat dataset besar sekaligus ke memori (wajib streaming/chunking dan tutup koneksi DB/HTTP dengan context manager `with`).
- **Manajemen Dependency Tunggal:** seluruh dependency runtime berada pada 1 environment/virtualenv/image; pin versi seluruh paket utama di `pyproject.toml` / lockfile agar upgrade orchestrator tidak memicu dependency conflict.
- **Subprocess untuk CLI Eksternal:** jalankan CLI (`dbt`, `sling`, skrip lokal) melalui subprocess dengan `timeout`, penangkapan `stdout`/`stderr` terstruktur, dan pengecekan exit code non-zero.
- **Kapan Wajib Migrasi:** bila kebutuhan dependency antar-sumber mulai bertabrakan atau konsumsi RAM 1 job mengganggu kestabilan scheduler/worker, migrasi ke `thin-orchestrator-containers` atau `hybrid-pushdown`.

### Anti-Pattern
- Mengimpor modul heavy compute di top-level file DAG sehingga scheduler ikut membengkak memorinya.
- Menyimpan state atau file temporer besar di `/tmp` tanpa pembersihan (`try...finally` / `TemporaryDirectory`) hingga disk worker penuh.

<!-- checklist -->
- [ ] Logika extract/load/push dipisah ke modul terpisah dan dipanggil dari dalam fungsi task, bukan ditulis inline di definisi pipeline.
- [ ] Seluruh pemrosesan data in-process memakai streaming/chunking dan membersihkan file temporer pada blok `finally`.
- [ ] Pemanggilan CLI eksternal via subprocess wajib memiliki timeout eksplisit dan propagasi exit code gagal.
