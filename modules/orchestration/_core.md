---
id: orchestration/_core
domain: orchestration
group: _core
title: Standar Inti Orchestration
description: "Aturan wajib orkestrasi pipeline: deterministik window anti-now(), zero heavy parse-time work, pool & max_active_runs, timeout/smart retry, Quality Gate circuit breaker, backfill aman, dan CI DAG integrity."
order: 0
---

<!-- target: orchestration -->
## Standar Inti Orchestration (Deterministic, Resilient, & Backfill-Safe)

Aturan berikut berlaku wajib untuk seluruh definisi DAG, asset graph, flow, maupun jadwal pipeline di repositori ini tanpa pengecualian.

### 1. Deterministic Time Window (Anti `now()`)
- **Wajib:** setiap task/asset menerima parameter waktu eksplisit dari konteks eksekusi orchestrator (`logical_date` / `ds` / `data_interval_start` / `data_interval_end` / `partition_key` / `window_start` & `window_end` dalam UTC ISO-8601).
- **Dilarang:** memanggil `datetime.now()`, `date.today()`, atau `CURRENT_TIMESTAMP` mentah di dalam logika filter extract/transform/push untuk menentukan rentang data yang diproses.
- Semua window wajib bersifat half-open `[window_start, window_end)` agar tidak ada baris ganda atau hilang di batas interval.

```python
# BENAR: parameter window deterministik dari konteks run
def run_extract(window_start: str, window_end: str, source: str) -> None:
    cmd = [
        "ingest",
        "--source", source,
        "--start-at", window_start,
        "--end-at", window_end,
    ]
    execute_checked(cmd)

# SALAH: bergantung pada jam dinding saat eksekusi (merusak backfill & retry)
# window_end = datetime.now(timezone.utc)
```

### 2. Zero Heavy Work at Parse Time
- File definisi pipeline (DAG/Asset/Flow) diparse ulang setiap beberapa detik oleh scheduler.
- **Dilarang di top-level modul definisi pipeline:** koneksi database, HTTP call ke API eksternal, membaca file besar, query secret manager berulang, atau `import` library berat (`pandas`, `polars`, `pyspark`, `torch`).
- Pindahkan seluruh import berat dan koneksi I/O ke dalam fungsi eksekusi task atau container worker terpisah.

### 3. Concurrency, Resource Pools, & Anti-Overlap
- Tetapkan `max_active_runs=1` (atau concurrency limit per pipeline) pada pipeline stateful/incremental agar dua run jadwal yang sama tidak saling menimpa watermark atau staging table.
- Lindungi sistem sumber (OLTP read-replica, API dengan kuota ketat, DWH) menggunakan **resource pool / concurrency slot** per sistem sumber (mis. `pool="oltp_replica"` max 2 slot, `pool="partner_api"` max 1 slot).
- Untuk beberapa pipeline yang berbagi kredensial OAuth atau rate-limit dari sumber yang sama, wajib arahkan ke pool dan lock refresh token yang sama.

### 4. Timeout, Smart Retry, & Classification
- Setiap task wajib memiliki `execution_timeout` eksplisit (dilarang tak terbatas / default tanpa batas) agar task hang tidak menyandera slot worker.
- Konfigurasikan retry dengan **exponential backoff + jitter** (`retries=2..3`, delay bertahap).
- **Smart Retry:** hanya retry untuk *transient error* (network timeout, HTTP `429`/`502`/`503`/`504`, deadlock DB sementara). **Dilarang** auto-retry untuk error deterministik (`400`/`401`/`403`/`404`, schema validation error, SQL syntax error, atau Quality Gate failure) — langsung fail-fast dan kirim alert.

### 5. Quality Gate Circuit Breaker
- Setiap tahap transformasi menuju Serving wajib diikuti task/step Quality Gate (`dbt test`, validasi kontrak, atau rekonsiliasi) sebelum downstream (`push_serving` / export eksternal) dieksekusi.
- Bila Quality Gate gagal, pipeline wajib berhenti (circuit breaker aktif) sehingga data cacat tidak pernah menyentuh Serving Store maupun konsumen App/BI.

### 6. Safe Catchup & Explicit Backfill
- Default seluruh pipeline terjadwal wajib `catchup=False` (atau mekanisme ekuivalen) agar restart atau deployment baru tidak memicu banjir ratusan run historis secara mendadak.
- Meskipun `catchup=False`, setiap pipeline wajib mendukung **backfill manual eksplisit** untuk rentang tanggal tertentu (`--start-date` sampai `--end-date`) secara idempoten tanpa merusak data di luar rentang tersebut.

<!-- checklist -->
- [ ] Seluruh job menerima window waktu eksplisit (UTC half-open `[start, end)`) tanpa `datetime.now()` / `date.today()` di logika rentang data.
- [ ] File definisi pipeline bebas dari koneksi DB, HTTP call, dan import library berat pada top-level parse time.
- [ ] Setiap pipeline mengatur `max_active_runs`, resource pool untuk sumber sensitif, `execution_timeout`, dan smart retry khusus transient error.
- [ ] Task Quality Gate terpasang sebagai circuit breaker yang memblokir downstream Serving saat gagal.
- [ ] Default `catchup=False` aktif dan pipeline teruji aman untuk backfill manual rentang tanggal.

<!-- target: git -->
## DAG & Pipeline Integrity Check di CI

Setiap perubahan di direktori `orchestration/` wajib melewati validasi statis dan parse-time test di Pull Request CI sebelum di-merge.

### Aturan Wajib CI Orchestration
- Jalankan **parse/import integrity test** pada seluruh definisi DAG/Asset/Flow tanpa koneksi ke DB produksi maupun API eksternal:
  - Memastikan nol syntax error, nol `ImportError`, nol *circular dependency* (cycle), dan nol duplicate ID.
  - Memastikan waktu parse tiap file definisi tetap cepat (mis. `< 2 detik` per file) untuk mendeteksi kebocoran kerja berat di parse time.
  - Memvalidasi atribut wajib pada setiap pipeline: `execution_timeout` terdefinisi, `catchup=False` (kecuali pengecualian terdokumentasi), `max_active_runs` terpasang, dan `owner`/tags lengkap.
- Untuk orchestrator deklaratif (YAML/JSON), wajib jalankan schema validator/CLI validate bawaan pada CI.

```python
# Contoh pytest integrity test untuk definisi pipeline
def test_pipeline_definitions_have_no_cycles_and_fast_parse():
    elapsed_sec, pipelines = load_all_pipelines_offline()
    assert elapsed_sec < 5.0, "Parse time terlalu lambat; cek top-level I/O atau heavy import"
    assert len(pipelines) > 0
    for pipe in pipelines:
        assert pipe.catchup is False
        assert pipe.execution_timeout is not None
        assert pipe.max_active_runs >= 1
```

<!-- checklist -->
- [ ] CI menjalankan parse & cycle-detection test offline untuk seluruh definisi di `orchestration/`.
- [ ] Test CI memverifikasi batas waktu parse serta keberadaan `execution_timeout`, `catchup=False`, dan `max_active_runs`.
