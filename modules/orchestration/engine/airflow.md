---
id: orchestration/engine/airflow
domain: orchestration
group: engine
title: Apache Airflow
description: Standar pengembangan DAG, TaskFlow API, Datasets/Assets, Connections, Pools, dan operasional metadata DB Apache Airflow.
order: 30
conflicts:
  - orchestration/engine/dagster
  - orchestration/engine/prefect
  - orchestration/engine/kestra
  - orchestration/engine/lightweight-scheduler
---

<!-- target: orchestration -->
## Engine Orchestrator: Apache Airflow

Aturan standar penulisan DAG Apache Airflow agar parse-time ringan, bebas bocor secret, dan stabil di produksi.

### Pola Wajib DAG Airflow
- **Gunakan TaskFlow API (`@dag`, `@task`) & Operator Resmi:** utamakan `@dag`/`@task` untuk kontrol alur yang bersih dan operator khusus (`DockerOperator`, `KubernetesPodOperator`, `SQLExecuteQueryOperator`, `BashOperator` terkontrol) sesuai model eksekusi.
- **Anti `Variable.get()` di Top-Level:** dilarang memanggil `Variable.get()` atau `BaseHook.get_connection()` di luar fungsi task/template — setiap panggilan top-level menghantam metadata DB pada setiap siklus parse scheduler. Gunakan Jinja template (`{{ var.value.key }}`) atau panggil di dalam body task.
- **Data Interval Eksplisit:** selalu gunakan `{{ data_interval_start }}` dan `{{ data_interval_end }}` (atau `ds` / `logical_date`), bukan `datetime.now()` maupun `execution_date` yang sudah deprecated.
- **Parameter DAG Wajib:** setiap DAG wajib mendeklarasikan `dag_id` konsisten (`<domain>_<pipeline>_<cadence>`), `start_date` statis UTC (anti `days_ago()`), `catchup=False`, `max_active_runs`, `default_args` dengan `retries`, `retry_delay`, `retry_exponential_backoff=True`, `execution_timeout`, dan `on_failure_callback`.
- **XCom Ringan:** dilarang menyimpan DataFrame/list besar di XCom (memenuhi metadata DB). Kirim hanya URI storage, `batch_id`, atau summary JSON kecil.
- **Asset/Dataset Awareness:** bila memakai paradigma `asset-based`, deklarasikan `outlets=[Dataset(...)]` / `@asset` serta `schedule=[Dataset(...)]` agar downstream terpicu berbasis data.

```python
from datetime import datetime, timedelta, timezone
from airflow.decorators import dag, task

@dag(
    dag_id="commerce_orders_15m",
    schedule="*/15 * * * *",
    start_date=datetime(2025, 1, 1, tzinfo=timezone.utc),
    catchup=False,
    max_active_runs=1,
    default_args={
        "retries": 2,
        "retry_delay": timedelta(minutes=2),
        "retry_exponential_backoff": True,
        "execution_timeout": timedelta(minutes=12),
    },
    tags=["ingestion", "commerce"],
)
def commerce_orders_pipeline():
    @task(pool="partner_api_pool")
    def extract(data_interval_start=None, data_interval_end=None) -> dict:
        return {"start": data_interval_start.isoformat(), "end": data_interval_end.isoformat()}

    extract()

commerce_orders_pipeline()
```

<!-- checklist -->
- [ ] Seluruh DAG bebas dari `Variable.get()` dan `BaseHook.get_connection()` di top-level modul.
- [ ] Setiap DAG memakai `start_date` statis UTC, `catchup=False`, `max_active_runs`, `execution_timeout`, dan `data_interval_start`/`data_interval_end`.
- [ ] XCom hanya menyimpan metadata ringan (URI/batch_id/metric summary), bukan payload data besar.

<!-- target: ops -->
## Operasional Apache Airflow

Konfigurasi infrastruktur wajib untuk menjaga metadata DB, scheduler, dan webserver Airflow tetap aman dan stabil.

### Aturan Wajib Ops Airflow
- **Metadata DB Produksi:** wajib gunakan PostgreSQL terdedikasi (dilarang SQLite di staging/produksi) dan jadwalkan backup harian `pg_dump` serta maintenance `airflow db clean` berkala agar tabel `xcom`, `task_instance`, dan `log` tidak membengkak.
- **Kunci Enkripsi Tetap:** `AIRFLOW__CORE__FERNET_KEY` dan `AIRFLOW__WEBSERVER__SECRET_KEY` wajib diset secara eksplisit dari Secret Manager / `.env.prod` (dilarang biarkan acak per restart container karena merusak enkripsi Connections).
- **Connections via Environment / Secret Backend:** injeksikan kredensial lewat `AIRFLOW_CONN_<ID>` atau Secrets Backend, bukan input manual tidak terdokumentasi di UI.
- **Proteksi UI & API:** Webserver/API Server Airflow dilarang terekspos publik tanpa autentikasi kuat + reverse proxy TLS/VPN; nonaktifkan `load_examples = False`.
- **Healthcheck Scheduler & Triggerer:** pasang healthcheck pada scheduler (`airflow jobs check --job-type SchedulerJob`) dan komponen triggerer (bila memakai deferrable sensors).

<!-- checklist -->
- [ ] Metadata DB Airflow menggunakan PostgreSQL dengan backup terjadwal serta job pembersihan historis (`airflow db clean`).
- [ ] `FERNET_KEY` dan `SECRET_KEY` disuntikkan persisten dari secret management dan `AIRFLOW__CORE__LOAD_EXAMPLES=False` aktif.
- [ ] UI Webserver Airflow terisolasi di belakang VPN/reverse proxy TLS dengan autentikasi aktif.
