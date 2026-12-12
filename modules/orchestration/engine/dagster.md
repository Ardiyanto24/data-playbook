---
id: orchestration/engine/dagster
domain: orchestration
group: engine
title: Dagster
description: Standar pengembangan Software-Defined Assets, Resources, Partitions, Asset Checks, dan operasional Daemon/Code Location Dagster.
order: 31
conflicts:
  - orchestration/engine/airflow
  - orchestration/engine/prefect
  - orchestration/engine/kestra
  - orchestration/engine/lightweight-scheduler
---

<!-- target: orchestration -->
## Engine Orchestrator: Dagster

Aturan standar pengembangan pipeline di Dagster agar asset graph bersih, mudah diuji lokal, dan konsisten antara Ingestion, DWH, dan Serving.

### Pola Wajib Dagster
- **Software-Defined Assets (SDA) sebagai Primitif Utama:** modelkan tabel/artefak data sebagai `@asset` dengan `key_prefix` atau `AssetKey` terstruktur (mis. `["raw", "orders"]`, `["serving", "order_summary"]`). Gunakan `@asset_check(blocking=True)` untuk Quality Gate yang memblokir downstream.
- **ConfigurableResource untuk Semua I/O:** seluruh koneksi DB, DWH, Object Storage, dan API wajib didefinisikan sebagai `ConfigurableResource` dengan `EnvVar("...")` agar mudah di-mock pada unit test dan tidak memanggil env mentah tersebar di kode.
- **Integrasi Manifest Native:** bila memakai `dbt` atau `dlt`, muat aset langsung lewat `dagster-dbt` (`@dbt_assets` dari `manifest.json` yang sudah dikompilasi) atau `dagster-dlt` agar lineage dan test tersinkron otomatis tanpa duplikasi manual.
- **Partitions & Backfill Policy:** gunakan `DailyPartitionsDefinition` / `HourlyPartitionsDefinition` / `DynamicPartitionsDefinition` dengan `BackfillPolicy.single_run()` atau `multi_run(max_partitions_per_run=...)` untuk mencegah ledakan run saat backfill.
- **Metadata Materialisasi:** kembalikan `MaterializeResult(metadata={"rows": ..., "window_start": ..., "batch_id": ...})` di setiap aset utama.
- **Code Location Terpisah:** daftarkan seluruh `assets`, `asset_checks`, `jobs`, `schedules`, `sensors`, dan `resources` pada 1 objek `Definitions` per code location tanpa eksekusi I/O saat import.

```python
import dagster as dg

daily_partitions = dg.DailyPartitionsDefinition(start_date="2025-01-01", timezone="UTC")

@dg.asset(
    key_prefix=["raw", "commerce"],
    partitions_def=daily_partitions,
    retry_policy=dg.RetryPolicy(max_retries=2, delay=60, backoff=dg.Backoff.EXPONENTIAL),
)
def orders(context: dg.AssetExecutionContext) -> dg.MaterializeResult:
    window = context.partition_time_window
    rows = run_extract_window(window.start.isoformat(), window.end.isoformat())
    return dg.MaterializeResult(
        metadata={"rows": rows, "window_start": window.start.isoformat()}
    )
```

<!-- checklist -->
- [ ] Seluruh koneksi eksternal didefinisikan melalui `ConfigurableResource` + `EnvVar` dan mudah di-mock di unit test.
- [ ] Aset utama meng-emit `MaterializeResult` berisi metadata volume/window serta memiliki `@asset_check(blocking=True)` pada gate kritis.
- [ ] Definisi `Definitions` bebas dari I/O saat import dan memakai `BackfillPolicy` terkontrol pada aset berpartisi.

<!-- target: ops -->
## Operasional Dagster

Konfigurasi infrastruktur wajib untuk menjalankan `dagster-webserver`, `dagster-daemon`, gRPC code locations, dan storage metadata Dagster.

### Aturan Wajib Ops Dagster
- **Instance Storage (`dagster.yaml`):** wajib gunakan PostgreSQL (`PostgresRunStorage`, `PostgresEventLogStorage`, `PostgresScheduleStorage`) di staging/produksi — dilarang SQLite. Pasang `QueuedRunCoordinator` dengan `max_concurrent_runs` dan `tag_concurrency_limits` untuk melindungi OLTP/API.
- **Pemisahan Proses:** jalankan `dagster-webserver`, `dagster-daemon`, dan gRPC user-code server pada service/container terpisah agar reload/crash kode pipeline tidak menjatuhkan UI maupun scheduler daemon.
- **Run Launcher Terisolasi:** gunakan `DockerRunLauncher` atau `K8sRunLauncher` bila memakai `thin-orchestrator-containers` agar tiap run mendapat batas CPU/RAM sendiri.
- **Compute Log Storage & Retention:** arahkan compute logs ke Object Storage (S3/GCS/MinIO) atau volume dengan rotasi otomatis; jadwalkan backup harian PostgreSQL metadata Dagster.
- **Proteksi UI:** `dagster-webserver` tidak memiliki auth bawaan pada versi OSS — **wajib** ditempatkan di balik VPN atau reverse proxy ber-autentikasi (Basic Auth/OAuth2 Proxy + TLS).

<!-- checklist -->
- [ ] `dagster.yaml` menggunakan PostgreSQL storage, `QueuedRunCoordinator` dengan concurrency limits, dan backup DB terjadwal.
- [ ] `dagster-webserver`, `dagster-daemon`, dan gRPC code location dipisahkan ke container/service independen.
- [ ] UI `dagster-webserver` dilindungi VPN atau reverse proxy ber-autentikasi + TLS (tidak pernah terekspos langsung ke publik).
