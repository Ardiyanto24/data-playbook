---
id: serving/pusher/python-custom-loader
domain: serving
group: pusher
title: Python Custom Serving Loader
description: Skrip/service pusher Python (psycopg COPY, Polars, DuckDB, atau redis-py) yang terstruktur, streaming anti-OOM, idempoten, dengan rekonsiliasi otomatis dan structured logging.
order: 60
---

## Engine Push: Python Custom Loader

Sinkronisasi dari DWH ke Serving Store dilakukan melalui modul/CLI Python khusus (mis. `psycopg` v3 `COPY`, `polars`, `duckdb`, `clickhouse-connect`, atau `redis-py`) untuk kontrol penuh atas transformasi serialisasi, rekonsiliasi, dan alur transaksi swap.

### Aturan Wajib (Do)

1. **Streaming / Chunked Transfer Anti-OOM:** Dilarang memanggil `.fetchall()` atau memuat seluruh mart jutaan baris ke satu DataFrame di RAM sekaligus. Gunakan server-side cursor, Arrow RecordBatch reader, atau streaming batch berukuran terkontrol (mis. `10.000`–`50.000` baris per chunk) langsung dialirkan ke protokol `COPY` / bulk insert.
2. **Protokol Bulk Native:**
   - Ke PostgreSQL: wajib gunakan `psycopg` v3 `with cur.copy("COPY serving.tbl_next (...) FROM STDIN (FORMAT BINARY)") as copy:` atau `FORMAT CSV`.
   - Ke ClickHouse: wajib gunakan `insert_arrow()` / `insert_df()` dalam batch besar.
   - Ke Redis/Valkey: wajib gunakan `pipeline()` per batch `500`–`2.000` key.
3. **Kontrak CLI & Konfigurasi Deklaratif:** Entrypoint pusher harus mendukung parameter deterministik (`--group`, `--table`, `--window-start`, `--window-end`, `--dry-run`) dan membaca daftar tabel + query sumber + target dari file konfigurasi terstruktur di Git, bukan hardcode tersebar.
4. **Rekonsiliasi Built-In & Transaksi Bersih:** Sebelum swap/commit final, loader wajib membandingkan `source_rows` vs `loaded_rows` serta checksum/sum metrik utama yang diambil dari DWH, lalu mencatat structured JSON log (`table`, `sync_group`, `rows_read`, `rows_written`, `reconcile_status`, `duration_ms`, `batch_id`).
5. **Timeout, Retry Transient & Cleanup Staging:** Pasang connect/read timeout eksplisit pada koneksi DWH dan Serving, lakukan retry dengan exponential backoff hanya pada error jaringan/transient, dan pastikan tabel/file staging sementara dibersihkan jika gagal (atau dipertahankan terkontrol untuk investigasi tanpa memakan disk).

### Larangan Keras (Don't)

- **Dilarang memakai `executemany()` dengan loop `INSERT` mentah** atau ORM (`SQLAlchemy` object per row) untuk memuat puluhan ribu hingga jutaan baris ke Serving DB.
- **Dilarang memanggil `pandas.read_sql()` + `df.to_sql()` tanpa chunking dan tanpa `method=psql_copy`** untuk dataset besar (boros RAM dan lambat).
- **Dilarang mencetak connection string, password, atau payload data sensitif** ke stdout/log.

### Contoh Pola Streaming `COPY` Anti-OOM (`psycopg` v3)

```python
with dwh_conn.cursor(name="mart_stream") as src_cur:
    src_cur.itersize = 20_000
    src_cur.execute(source_sql, {"window_start": start_at, "window_end": end_at})
    with serving_conn.cursor() as dst_cur:
        with dst_cur.copy(
            "COPY serving.sales_daily_next (order_date, tenant_id, net_revenue, _synced_at) FROM STDIN"
        ) as copy:
            while batch := src_cur.fetchmany(20_000):
                for row in batch:
                    copy.write_row(row)
```

<!-- checklist -->
- [ ] Python loader mengalirkan data secara streaming/chunked (nol `.fetchall()` penuh ke RAM) menggunakan protokol bulk native (`COPY`, Arrow batch, atau Redis pipeline).
- [ ] Entrypoint CLI mendukung parameter deterministik (`--group`/`--table`, `--window-start`/`--window-end`, `--dry-run`) tanpa hardcode jadwal/window.
- [ ] Loader menjalankan rekonsiliasi baris & metrik kunci sebelum swap dan menulis structured log tanpa membocorkan kredensial.
