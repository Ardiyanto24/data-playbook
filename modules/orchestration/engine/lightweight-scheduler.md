---
id: orchestration/engine/lightweight-scheduler
domain: orchestration
group: engine
title: Lightweight Scheduler (Cron / Systemd / Ofelia / GitHub Actions)
description: Penjadwalan ringan berbasis Cron, systemd timer, Ofelia, atau GitHub Actions dengan file lock anti-overlap, wrapper window deterministik, dan alerting gagal.
order: 34
conflicts:
  - orchestration/engine/airflow
  - orchestration/engine/dagster
  - orchestration/engine/prefect
  - orchestration/engine/kestra
  - orchestration/model/asset-based
  - orchestration/parallelism/dynamic-fanout-partitioned
  - orchestration/runtime/multi-worker-queue
  - orchestration/runtime/kubernetes-or-managed
---

## Engine Orchestrator: Lightweight Scheduler (`Cron` / `systemd` / `Ofelia` / `GitHub Actions`)

Cocok untuk proyek MVP/kecil berjadwal sederhana yang belum membutuhkan control plane berat. Karena scheduler ringan tidak memiliki state machine bawaan, **seluruh guardrail (locking, timeout, retry, chaining, & alert) wajib dibangun dalam skrip wrapper standar**.

### Aturan Wajib Wrapper Scheduler Ringan
- **Anti-Overlap Lock Wajib (`flock` / `systemd`):** setiap cron job wajib dibungkus lock eksklusif (`flock -n /var/lock/<job>.lock ...` atau `concurrency` pada GitHub Actions) agar run lambat tidak bertabrakan dengan jadwal berikutnya.
- **Timeout & Fail-Fast Chaining:** jalankan pipeline dalam wrapper shell/Python dengan `set -euo pipefail` dan `timeout <durasi>` agar:
  - Tahap `extract -> transform -> quality_gate -> push_serving` berhenti seketika bila salah satu tahap gagal (Quality Gate circuit breaker).
  - Job hang otomatis dihentikan sebelum melewati batas waktu.
- **Window Deterministik & Mode Backfill:** skrip wrapper wajib menerima argumen opsional `--start-at` dan `--end-at` (UTC) untuk backfill manual; bila dijalankan terjadwal tanpa argumen, hitung batas window yang terkuantisasi bersih (mis. awal jam/hari UTC sebelumnya, bukan detik acak `now()`).
- **Alerting & Structured Log Wajib:** bungkus eksekusi dengan trap/exception handler yang selalu mencatat exit code + durasi ke file log ter-rotasi (atau `stdout` container) dan menembakkan webhook alert (Slack/Telegram/Email) saat exit code non-zero.
- **Schedule as Code:** seluruh jadwal (`crontab`, unit `systemd` `.timer`/`.service`, `ofelia.ini`, atau `.github/workflows/*.yml`) wajib disimpan di folder `orchestration/` dalam Git — dilarang mengedit `crontab -e` manual di server tanpa tercatat di repo.

```bash
#!/usr/bin/env bash
set -euo pipefail

JOB_NAME="daily_core_pipeline"
LOCK_FILE="/tmp/${JOB_NAME}.lock"
WINDOW_DATE="${1:-$(date -u -d 'yesterday' +%Y-%m-%d)}"

exec 9>"$LOCK_FILE"
if ! flock -n 9; then
  echo "{\"level\":\"warn\",\"job\":\"$JOB_NAME\",\"msg\":\"skipping overlapping run\"}"
  exit 0
fi

on_error() {
  local exit_code=$?
  send_alert_webhook "$JOB_NAME" "$WINDOW_DATE" "$exit_code"
  exit "$exit_code"
}
trap on_error ERR

timeout 25m run_ingest --date "$WINDOW_DATE"
timeout 15m run_dbt_build --date "$WINDOW_DATE"
timeout 10m run_push_serving --date "$WINDOW_DATE"
```

### Batas Eskalasi
Segera migrasi ke orchestrator penuh (Dagster/Airflow/Prefect/Kestra) bila proyek mulai membutuhkan asset lineage otomatis, dynamic fan-out per tenant/toko, multi-worker queue, atau lebih dari ~10 pipeline saling bergantung kompleks.

<!-- checklist -->
- [ ] Seluruh definisi jadwal disimpan di Git (`orchestration/`) dan dilindungi mekanisme anti-overlap (`flock` / concurrency group).
- [ ] Wrapper pipeline memakai `set -euo pipefail`, `timeout` eksplisit per tahap, dan menghentikan downstream bila Quality Gate gagal.
- [ ] Skrip mendukung argumen tanggal/window UTC eksplisit untuk backfill manual serta mengirim alert webhook saat terjadi error.
