---
id: orchestration/execution/thin-orchestrator-containers
domain: orchestration
group: execution
title: Thin Orchestrator + Isolated Containers
description: Orchestrator hanya mengatur jadwal, dependensi, retry, dan alerting; seluruh kerja berat dieksekusi pada container/pod terpisah per unit kerja.
order: 11
conflicts:
  - orchestration/execution/in-process-worker
  - orchestration/execution/hybrid-pushdown
---

<!-- target: orchestration -->
## Model Eksekusi: Thin Orchestrator + Isolated Containers

Orchestrator berperan murni sebagai **control plane** (penjadwalan, dependency graph, concurrency pool, retry, dan alerting). Seluruh eksekusi kerja berat (extractor per sumber, `dbt`, pusher Serving) dijalankan di **container/pod terpisah** (`DockerOperator`, `KubernetesPodOperator`, Cloud Run Job, ECS Task, atau container runner).

### Aturan Kontrak Orchestrator <-> Container
- **Zero Business Logic di Orchestrator:** image orchestrator dilarang memuat library data science/connector sumber berat; cukup SDK/operator untuk meluncurkan container dan membaca status exit code.
- **Kontrak CLI & Environment Seragam:** setiap container job wajib menerima parameter window deterministik melalui argumen CLI atau environment variable standar (`WINDOW_START`, `WINDOW_END`, `RUN_ID`, `SOURCE_NAME`) dan mematuhi konvensi exit code:
  - `0`: sukses.
  - Non-zero: gagal (dibedakan lewat kode/log antara transient error yang boleh retry vs fatal error).
- **Auto-Remove & Immutable Image Tag:** wajib aktifkan `auto_remove=True` (atau `ttlSecondsAfterFinished` di K8s) agar container mati tidak menumpuk di host; gunakan tag versi eksplisit/SHA digest (dilarang `:latest`).
- **Passing Metadata Kecil Saja:** pertukaran data antar-task (XCom/output) dibatasi hanya pada metadata ringan (path file Object Storage, `batch_id`, jumlah baris, watermark) — dilarang melewati payload dataset besar melalui metadata DB orchestrator.

```python
# Contoh kontrak peluncuran container terisolasi (konseptual)
run_extractor = ContainerJob(
    image="registry.internal/ingestor-orders:1.4.2",
    command=["--start-at", "{{ data_interval_start }}", "--end-at", "{{ data_interval_end }}"],
    environment={"RUN_ID": "{{ run_id }}"},
    mem_limit="1g",
    cpus=1.0,
    auto_remove=True,
    execution_timeout=timedelta(minutes=20),
)
```

<!-- checklist -->
- [ ] Image orchestrator bebas dari dependency extractor/transformasi berat dan hanya bertindak sebagai control plane.
- [ ] Setiap container job menerima parameter window UTC eksplisit, memakai image tag ter-pin (bukan `:latest`), dan mengaktifkan pembersihan otomatis (`auto_remove`).
- [ ] Pertukaran antar-step hanya mengirim metadata ringan (URI/batch_id/count), bukan payload data mentah.

<!-- target: ops -->
## Operasional Container Job untuk Thin Orchestrator

Menjalankan task sebagai container terpisah membutuhkan isolasi resource, keamanan akses Docker/K8s, dan kebijakan image lifecycle di lapisan Ops.

### Aturan Wajib Infrastruktur Container Runner
- **Batas Resource Wajib per Job:** setiap container ephemeral wajib diberi `mem_limit`, `cpus`, dan batas disk/ephemeral storage eksplisit agar 1 job anomali tidak memicu OOM-killer pada node orchestrator atau DWH.
- **Keamanan Akses Runtime:**
  - Bila memakai Docker daemon di VPS, batasi akses socket melalui Docker Socket Proxy (hanya izinkan endpoint container/image yang dibutuhkan) atau isolasi jaringan ketat; jangan ekspos Docker TCP tanpa TLS mutual auth.
  - Pada Kubernetes/Cloud Run/ECS, gunakan Service Account / IAM Role per job dengan prinsip *least privilege* (extractor hanya punya akses tulis ke landing bucket/schema miliknya).
- **Kebersihan Image & Volume:** jadwalkan `docker image prune` / garbage collection berkala serta pastikan mount volume temporer tidak meninggalkan file yatim piatu di host.
- **Log Forwarding:** seluruh container job wajib menulis structured JSON logs ke `stdout`/`stderr` agar otomatis tertangkap oleh driver log orchestrator/host.

<!-- checklist -->
- [ ] Setiap container job ephemeral memiliki `mem_limit` dan limit CPU eksplisit serta menulis log JSON ke `stdout`/`stderr`.
- [ ] Akses runtime container (Docker socket proxy / IAM role / K8s ServiceAccount) mengikuti prinsip least privilege per job.
- [ ] Tersedia jadwal pembersihan otomatis untuk container berhenti dan image lama agar disk host tidak penuh.
