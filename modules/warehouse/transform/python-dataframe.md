---
id: warehouse/transform/python-dataframe
domain: warehouse
group: transform
title: Python DataFrame (Polars / DuckDB-Python / Pandas)
description: Transformasi data menggunakan Python DataFrame (Polars, DuckDB-Python, atau Pandas) dengan disiplin lazy/streaming, tipe eksak, anti-loop, dan unit test
order: 63
provides:
  - transform:external-compute
---

## Tool Transformasi: Python DataFrame (Polars / DuckDB-Python / Pandas)

Gunakan Python DataFrame secara terukur untuk transformasi eksternal, pre-processing EtLT, parsing struktur kompleks, atau perhitungan analitik/ML yang sulit diekspresikan di SQL murni.

1. **Pemilihan Engine & Disiplin Memori (Anti-OOM):**
   - **Utamakan `Polars` (`LazyFrame` + `.collect(engine="streaming")`) atau `DuckDB-Python`** untuk pemrosesan data menengah–besar karena mendukung eksekusi multi-thread, predicate pushdown pada Parquet, dan penggunaan RAM jauh lebih efisien dibanding Pandas eager.
   - Bila memakai `Pandas`, wajib gunakan backend tipe modern (`pyarrow` dtype) dan proses dalam **chunk terpartisi** (`chunksize` / per tanggal partisi); dilarang memuat file/tabel ber-gigabyte ke RAM dalam satu DataFrame sekaligus.
   - Lepaskan objek sementara besar (`del df`) dan hindari rantai `.copy()` berulang di dalam loop partisi.

2. **Tipe Data Eksak & Anti-Loop Vectorization:**
   - **Dilarang iterasi baris per baris** (`df.iterrows()`, `df.apply(axis=1)` dengan fungsi Python murni) pada dataset besar — selalu gunakan ekspresi vectorized (`pl.col(...).when(...).then(...)`, `np.where`, operasi columnar).
   - **Presisi Uang & Waktu:** dilarang memakai `float64` untuk nilai uang — gunakan `pl.Decimal(18, 2)` / `decimal.Decimal` / integer minor-unit `Int64`. Seluruh kolom waktu wajib timezone-aware **UTC** (`pl.Datetime("us", "UTC")` atau `pd.to_datetime(..., utc=True)`).
   - Definisikan **skema input & output eksplisit** (via `Pandera`, `Patito`, `Pydantic`, atau `pl.Schema`) dan validasikan sebelum menulis ke DWH/Parquet agar tipe kolom tidak berubah diam-diam akibat data kosong atau nilai `NaN`.

3. **Arsitektur Kode & Pengujian:**
   - Pisahkan **pure transformation functions** (`transform_<entity>(df: LazyFrame, window: DateWindow) -> LazyFrame`) dari kode I/O (baca S3/DB, tulis Parquet/COPY ke DWH).
   - Setiap fungsi transformasi kritis wajib memiliki **unit test `pytest`** berbasis DataFrame fixture kecil yang menguji edge case: `NULL`, string kosong, late-arriving duplicate, pembulatan desimal uang, dan pergantian zona waktu/tanggal.
   - Tulis output ke storage/DWH secara **bulk & idempoten** (Parquet terpartisi atomic overwrite atau staging table + `MERGE`), bukan loop `INSERT`.

<!-- checklist -->
- [ ] Pemrosesan data besar memakai mode lazy/streaming (`Polars LazyFrame` / `DuckDB-Python`) atau chunk terpartisi untuk mencegah OOM
- [ ] Tidak ada iterasi baris per baris (`iterrows`/`apply(axis=1)`); seluruh logika memakai ekspresi vectorized/columnar
- [ ] Nilai uang memakai `Decimal` atau `Int64` minor-unit (bebas `float64`), timestamp ber-timezone `UTC`, dan skema output divalidasi eksplisit sebelum write
- [ ] Logika transformasi dipisah sebagai pure functions dari lapisan I/O dan tercakup oleh unit test `pytest` termasuk edge case `NULL`/duplikasi
