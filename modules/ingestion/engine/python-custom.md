---
id: ingestion/engine/python-custom
domain: ingestion
group: engine
title: Python Custom Extractor
description: Pipeline ingestion berbasis skrip Python custom (httpx, psycopg/sqlalchemy, polars/pyarrow) dengan struktur bersih, typing ketat, dan streaming anti-OOM
order: 10
provides:
  - ingest:python
  - ingest:code
---

## Engine Ingestion: Python Custom (`httpx` / `psycopg` / `polars` / `pyarrow`)

Gunakan pola rekayasa berikut untuk setiap extractor/loader yang ditulis langsung dengan Python:

1. **Pemilihan Library & Kontrak Standar:**
   - Gunakan client modern yang mendukung timeout, connection pooling, dan streaming: `httpx` (atau `requests.Session` terkonfigurasi) untuk HTTP/API, `psycopg` (v3) / `sqlalchemy` untuk database relasional, serta `polars` / `pyarrow` untuk serialisasi Parquet/NDJSON berkinerja tinggi.
   - Pisahkan tanggung jawab secara tegas per modul: `client.py` (HTTP/DB transport, auth, retry), `extractor.py` (pagination/cursor, streaming generator), `validator.py` (validasi skema & bad records), dan `loader.py` (bulk write & commit watermark).
   - Wajib menerapkan type hints (`mypy`/`pyright` clean) dan dependency management deterministik (`pyproject.toml` + lockfile `uv.lock`/`poetry.lock`).

2. **Streaming Generator & Bulk Load (Anti-OOM):**
   - Fungsi ekstraksi wajib mengembalikan `Iterator[list[dict[str, Any]]]` atau `Iterator[pa.RecordBatch]` (chunked generator), bukan menumpuk seluruh hasil ke satu `list` di memori.
   - Untuk penulisan ke database target, gunakan mekanisme bulk protocol (mis. PostgreSQL `COPY`, `pyarrow`/Parquet batch upload, atau `executemany` ber-chunk); **dilarang** melakukan `INSERT` satuan di dalam loop per baris.
   - Tutup seluruh resource (`Client`, koneksi DB, file handle) menggunakan context manager (`with` / `try...finally`).

3. **Retry, Timeout & Graceful Failure:**
   - Pasang `httpx.Timeout(connect=10.0, read=60.0, write=30.0, pool=10.0)` atau ekuivalen di client transport — **dilarang** membuat panggilan HTTP tanpa parameter `timeout`.
   - Gunakan wrapper retry terkontrol (mis. `tenacity` dengan `wait_random_exponential` dan batas `stop_after_attempt`) yang hanya menangkap error jaringan/timeout/`429`/`5xx`, serta membaca header `Retry-After` bila tersedia.
   - Kembalikan exit code non-zero yang jelas ketika job gagal agar orchestrator dapat memicu retry/alerting secara akurat; jangan menelan exception dengan `except Exception: pass`.

4. **Konfigurasi, Entrypoint CLI & Pengujian:**
   - Baca seluruh konfigurasi dan kredensial dari environment variable tervalidasi saat startup (mis. `pydantic-settings`), bukan hardcode di skrip.
   - Sediakan entrypoint CLI standar (mis. `python -m ingestion.cli --source <src> --resource <res> --start-at <iso> --end-at <iso>`) yang mendukung mode `--dry-run`.
   - Sediakan unit test (`pytest`) menggunakan mock HTTP/fixture lokal untuk menguji pagination, retry `429`, idempotency, dan pembaruan watermark tanpa menyentuh sistem produksi.

<!-- checklist -->
- [ ] Struktur kode Python custom memisahkan lapisan client/transport, extractor (chunked generator), validator, dan bulk loader tanpa memuat seluruh dataset ke RAM
- [ ] Semua client HTTP/DB menetapkan timeout eksplisit, connection pooling lewat context manager, serta retry exponential backoff + jitter yang menghormati `429 Retry-After`
- [ ] Penulisan ke target memakai bulk protocol (bukan loop `INSERT` per baris) dan exit code non-zero dikembalikan saat kegagalan fatal
- [ ] Entrypoint CLI menerima parameter window eksplisit (`--start-at`/`--end-at`), konfigurasi divalidasi fail-fast, dan tersedia unit test `pytest` untuk pagination & idempotency
