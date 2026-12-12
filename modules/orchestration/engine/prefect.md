---
id: orchestration/engine/prefect
domain: orchestration
group: engine
title: Prefect
description: Standar pengembangan Flows, Tasks, Deployments, Work Pools, Concurrency Limits, dan operasional Prefect Server/Workers.
order: 32
conflicts:
  - orchestration/engine/airflow
  - orchestration/engine/dagster
  - orchestration/engine/kestra
  - orchestration/engine/lightweight-scheduler
---

<!-- target: orchestration -->
## Engine Orchestrator: Prefect

Aturan standar pengembangan pipeline di Prefect agar flow deterministik, observability lengkap, dan isolasi eksekusi terkendali.

### Pola Wajib Prefect
- **Typed Flow Parameters:** setiap `@flow` wajib menerima parameter window eksplisit bertipe Python (`window_start: datetime | None = None`, `window_end: datetime | None = None`) dengan resolusi deterministik dari scheduled start time (bukan `datetime.now()` acak di tengah proses).
- **Task Granularity & Smart Retry:** gunakan `@task(retries=2, retry_delay_seconds=exponential_backoff(30), retry_condition_fn=is_transient_error, timeout_seconds=900)` untuk operasi I/O agar error permanen (4xx/schema error) tidak di-retry sia-sia.
- **Global Concurrency Limits & Tags:** lindungi OLTP/API dengan `concurrency("partner_api", occupy=1)` atau tag-based concurrency limits sehingga flow paralel tidak membanjiri sumber.
- **Deployment Deklaratif (`prefect.yaml`):** seluruh deployment, jadwal cron UTC, work pool, dan job variables wajib dideklarasikan dalam kode (`prefect.yaml` / `flow.deploy()`), bukan dibuat manual lewat UI.
- **Artifacts & Structured Logging:** gunakan `get_run_logger()` serta buat Prefect Markdown/Table Artifact untuk ringkasan metrik DQ dan rekonsiliasi tiap run.
- **Asset/Result Persistence:** aktifkan `persist_result=False` secara default untuk payload besar; hanya persist referensi/URI ringan di result storage (S3/GCS/MinIO) bila diperlukan caching.

```python
from prefect import flow, task, get_run_logger
from prefect.concurrency.sync import concurrency

@task(retries=2, retry_delay_seconds=[30, 120], timeout_seconds=600)
def extract_orders(window_start: str, window_end: str) -> dict:
    with concurrency("oltp_replica", occupy=1):
        return run_extract_window(window_start, window_end)

@flow(name="commerce-orders-15m", timeout_seconds=900)
def commerce_orders_flow(window_start: str, window_end: str) -> None:
    logger = get_run_logger()
    stats = extract_orders(window_start, window_end)
    logger.info("Extract selesai: %s", stats)
```

<!-- checklist -->
- [ ] Setiap `@flow` menerima parameter window deterministik dan seluruh deployment dideklarasikan di kode (`prefect.yaml` / skrip deploy).
- [ ] Task I/O menggunakan `timeout_seconds`, retry backoff dengan `retry_condition_fn` khusus transient error, dan global concurrency limit untuk sumber sensitif.
- [ ] Result persistence dibatasi pada metadata ringan; tidak menyimpan DataFrame/payload mentah besar di state storage Prefect.

<!-- target: ops -->
## Operasional Prefect

Konfigurasi infrastruktur wajib untuk Prefect Server (self-hosted) atau Prefect Cloud beserta Work Pools dan Workers.

### Aturan Wajib Ops Prefect
- **Database Server (Self-Hosted):** wajib gunakan PostgreSQL terdedikasi untuk `PREFECT_API_DATABASE_CONNECTION_URL` (dilarang SQLite di staging/produksi) dengan backup harian dan retention policy pembersihan flow run logs.
- **Work Pool & Worker Isolation:** pisahkan Work Pool berdasarkan profil beban (`docker-pool`, `k8s-pool`, `process-pool`), tetapkan batas konkurensi pada level Work Pool (`--limit`), dan atur batas CPU/RAM di base job template.
- **Blocks & Secrets:** simpan kredensial di Secret Manager eksternal atau environment variable worker yang disuntikkan aman; hindari menyimpan plain-text credentials di `prefect.yaml`.
- **Keamanan API/UI:** bila self-hosted, wajib pasang autentikasi (`PREFECT_SERVER_API_AUTH_STRING` atau reverse proxy OAuth2/Basic Auth + TLS) dan batasi akses jaringan antara worker dan server di jaringan privat/VPN.

<!-- checklist -->
- [ ] Prefect Server self-hosted menggunakan PostgreSQL ber-backup harian serta Work Pool memiliki batas concurrency dan limit CPU/RAM di job template.
- [ ] `prefect.yaml` dan kode flow bebas dari kredensial plain-text; secret disuntikkan lewat Secret Manager atau env aman worker.
- [ ] Endpoint API dan UI Prefect terlindungi autentikasi + TLS di jaringan privat/VPN.
