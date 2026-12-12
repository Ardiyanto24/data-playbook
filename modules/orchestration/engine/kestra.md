---
id: orchestration/engine/kestra
domain: orchestration
group: engine
title: Kestra
description: Standar penulisan flow YAML deklaratif, namespace, plugin task runner, retry/timeout, dan operasional Kestra Server.
order: 33
conflicts:
  - orchestration/engine/airflow
  - orchestration/engine/dagster
  - orchestration/engine/prefect
  - orchestration/engine/lightweight-scheduler
---

<!-- target: orchestration -->
## Engine Orchestrator: Kestra

Aturan standar pengembangan flow YAML deklaratif di Kestra agar terstruktur, tervalidasi di Git/CI, dan aman saat eksekusi maupun backfill.

### Pola Wajib Flow Kestra
- **Git-First Deklaratif (Anti-Edit Manual UI):** seluruh file flow disimpan di `orchestration/flows/<namespace>/<flow_id>.yaml` dan disinkronkan via CI/CD (`kestra flow namespace update` atau Git Sync plugin) — dilarang mengedit flow produksi langsung lewat UI tanpa commit ke Git.
- **Namespace & Concurrency Limit:** kelompokkan flow secara hierarkis berdasarkan domain (`data.ingestion`, `data.warehouse`, `data.serving`) dan pasang blok `concurrency` (`limit: 1`, `behavior: QUEUE` atau `CANCEL`) untuk mencegah run tumpang tindih.
- **Window Deterministik via Expressions:** gunakan `{{ trigger.date }}` / `inputs.window_start` & `inputs.window_end` (dengan default berbasis trigger time saat terjadwal dan dapat di-override saat backfill manual), dilarang memakai `now()` mentah di query/skrip.
- **Isolasi Script via Task Runner:** untuk task Python/CLI (`io.kestra.plugin.scripts.python.Commands` atau `shell.Commands`), gunakan `taskRunner` terisolasi (`Docker` / `Kubernetes` / `CloudRun`) dengan `containerImage` berversi ter-pin (anti `:latest`) serta `timeout` eksplisit.
- **Retry & Error Handling:** pasang blok `retry` (`type: exponential`, `maxAttempt: 3`) pada task I/O dan blok `errors:` pada level flow untuk mengirim notifikasi terstruktur saat gagal.
- **Internal Storage untuk Artefak:** pertukarkan file menengah melalui Kestra Internal Storage (`outputFiles` / `{{ outputs.<task>.outputFiles[...] }}`) dan hindari mencetak payload besar ke log atau `outputs` variabel.

```yaml
id: commerce_orders_15m
namespace: data.ingestion
concurrency:
  limit: 1
  behavior: QUEUE

inputs:
  - id: window_start
    type: STRING
    required: false
  - id: window_end
    type: STRING
    required: false

tasks:
  - id: extract_orders
    type: io.kestra.plugin.scripts.shell.Commands
    timeout: PT12M
    retry:
      type: exponential
      interval: PT1M
      maxAttempt: 3
    taskRunner:
      type: io.kestra.plugin.scripts.runner.docker.Docker
      memory:
        memory: 1024m
    containerImage: registry.internal/ingestor-orders:1.4.2
    commands:
      - ingest --source commerce --start-at "{{ inputs.window_start ?? trigger.date }}" --end-at "{{ inputs.window_end ?? execution.startDate }}"

triggers:
  - id: every_15m
    type: io.kestra.plugin.core.trigger.Schedule
    cron: "*/15 * * * *"
    timezone: UTC
    recoverMissedSchedules: NONE
```

<!-- checklist -->
- [ ] Seluruh flow YAML dikelola Git-first dengan `concurrency.limit`, `timeout`, `retry`, `errors` handler, dan `recoverMissedSchedules: NONE` (kecuali backfill eksplisit).
- [ ] Parameter window mendukung override via `inputs` untuk backfill manual dan tidak memakai `now()` mentah di dalam skrip.
- [ ] Seluruh script task memakai image berversi ter-pin (bukan `:latest`) dengan batas memori eksplisit pada task runner.

<!-- target: ops -->
## Operasional Kestra

Konfigurasi infrastruktur wajib untuk menjalankan Kestra secara stabil dan aman di produksi.

### Aturan Wajib Ops Kestra
- **Repository & Queue Backend:** wajib gunakan PostgreSQL untuk repository & queue pada produksi (dilarang H2 embedded database) beserta backup harian DB dan konfigurasi purge eksekusi lama (`io.kestra.plugin.core.execution.PurgeExecutions`).
- **Internal Storage Terkelola:** pada produksi, arahkan `kestra.storage` ke Object Storage (S3/GCS/MinIO) atau volume berkapasitas terpantau dengan jadwal `PurgeCurrentExecutionFiles` agar disk tidak penuh oleh file sementara.
- **Secrets & Basic Auth:** aktifkan autentikasi Kestra (`kestra.server.basic-auth`) + reverse proxy TLS/VPN; simpan secret di env ter-encode (`SECRET_<NAME>` Base64) atau integrasi Secret Manager eksternal, jangan tulis langsung di YAML flow.
- **Resource Tuning JVM:** atur `-Xmx` / `JAVA_OPTS` dan `mem_limit` container Kestra secara eksplisit agar JVM tidak memicu OOM-killer pada host VPS.

<!-- checklist -->
- [ ] Kestra produksi memakai PostgreSQL repository (bukan H2) dengan backup harian dan jadwal purge log/eksekusi lama.
- [ ] `kestra.storage` memiliki pembersihan artefak berkala dan JVM container memiliki batas memori eksplisit (`JAVA_OPTS` + `mem_limit`).
- [ ] Autentikasi Kestra aktif di balik TLS/VPN dan seluruh secret disuntikkan melalui mechanism `secret(...)` tanpa plain-text di YAML.
