---
id: warehouse/transform/pyspark
domain: warehouse
group: transform
title: PySpark / Spark SQL
description: Transformasi terdistribusi dengan PySpark/Spark SQL yang mengutamakan built-in functions, anti-skew/anti-collect, explicit schema, dan idempotent partition write
order: 64
provides:
  - transform:external-compute
  - transform:sql-pushdown
---

## Tool Transformasi: PySpark / Spark SQL

Gunakan PySpark / Spark SQL untuk pemrosesan terdistribusi bervolume sangat besar (ratusan GB hingga TB per batch). Kesalahan kecil pada shuffle, UDF, atau aksi driver dapat melumpuhkan seluruh cluster.

1. **Built-in Functions, Catalyst Optimizer & Anti-UDF:**
   - Selalu gunakan **Spark SQL / `pyspark.sql.functions` built-in** agar Catalyst Optimizer dan Tungsten engine berjalan penuh.
   - **Dilarang memakai Python row-by-row UDF (`@udf`)** pada jalur data besar karena memicu serialisasi JVM ↔ Python per baris yang sangat lambat. Jika logika benar-benar tidak tersedia di fungsi built-in, gunakan **Pandas/Arrow Vectorized UDF (`@pandas_udf`)** atau Higher-Order Functions (`transform`, `filter`, `aggregate`).
   - Selalu definisikan **`StructType` schema eksplisit** saat membaca JSON/CSV (dilarang `inferSchema=True` di produksi karena memicu 2x full scan dan tipe tidak deterministik).
   - Wajib gunakan `DecimalType(18, 2)` / `LongType` minor-unit untuk uang dan kunci sesi ke UTC (`spark.conf.set("spark.sql.session.timeZone", "UTC")`).

2. **Anti-OOM Driver, Shuffle & Skew Guardrails:**
   - **Dilarang keras memanggil `.collect()`, `.toPandas()`, atau `.take(N)` besar** pada DataFrame produksi di driver node — memicu `OutOfMemoryError` pada driver.
   - Aktifkan **Adaptive Query Execution (`spark.sql.adaptive.enabled = true`)** dan *skew join handling* (`spark.sql.adaptive.skewJoin.enabled = true`).
   - Gunakan **`broadcast(dim_df)`** untuk join tabel fakta besar dengan tabel dimensi kecil (< 10–50 MB) guna menghilangkan shuffle besar; jangan broadcast tabel berukuran ratusan MB.
   - Hindari memanggil `.cache()` / `.persist()` sembarangan tanpa `.unpersist()` setelah selesai dipakai, dan hanya cache DataFrame yang benar-benar dipakai ulang >= 2 action.

3. **Idempotent Partition Write & Anti Small-Files:**
   - Untuk overwrite partisi incremental, aktifkan **`spark.sql.sources.partitionOverwriteMode = dynamic`** (atau gunakan `MERGE INTO` / `replaceWhere` pada Iceberg/Delta) — dilarang memakai `.mode("overwrite")` statis yang menghapus seluruh partisi historis di tabel.
   - Kendalikan jumlah file output sebelum write (`repartition(col("order_date"))` / `coalesce` terukur, atau table format auto-compaction) agar tidak menghasilkan ribuan file kecil (< 10 MB) di Object Storage.
   - Isolasikan logika transformasi sebagai fungsi murni `def build_<model>(df: DataFrame) -> DataFrame` yang diuji lewat `pytest` dengan local SparkSession (`local[2]`).

<!-- checklist -->
- [ ] Seluruh transformasi memakai built-in `pyspark.sql.functions` / Spark SQL (bebas Python row UDF) dengan `StructType` eksplisit dan `spark.sql.session.timeZone = UTC`
- [ ] Tidak ada `.collect()` / `.toPandas()` pada dataset produksi di driver; AQE, skew join, dan `broadcast()` dimensi kecil diterapkan terukur
- [ ] Penulisan incremental memakai `partitionOverwriteMode = dynamic` atau `MERGE`/`replaceWhere` (anti static full overwrite) dengan kontrol jumlah file output
- [ ] Fungsi transformasi PySpark dipisah dari I/O cluster dan memiliki unit test `pytest` pada local SparkSession
