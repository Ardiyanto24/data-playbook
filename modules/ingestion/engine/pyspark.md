---
id: ingestion/engine/pyspark
domain: ingestion
group: engine
title: PySpark / Apache Spark
description: Ingestion terdistribusi skala besar berbasis PySpark dengan explicit schema, partisi JDBC/file terukur, anti-collect, dan tuning resource cluster
order: 15
provides:
  - ingest:spark
  - ingest:code
---

<!-- target: ingestion -->
## Engine Ingestion: PySpark / Apache Spark

Gunakan PySpark untuk pemrosesan ingestion volume sangat besar (puluhan GB hingga TB per batch) dengan disiplin komputasi terdistribusi:

1. **Explicit Schema & Anti-Driver OOM:**
   - Wajib definisikan `StructType` skema secara eksplisit saat membaca CSV/JSON mentah (hindari `inferSchema=True` pada dataset besar yang memaksa double-scan dan rawan perubahan tipe tak terduga).
   - **Dilarang keras** memanggil `.collect()`, `.toPandas()`, atau `.take(N)` berukuran besar pada DataFrame ingestion di driver; seluruh operasi baca, validasi, penambahan kolom audit (`F.current_timestamp()`, `F.lit(...)`), dan tulis harus tetap terdistribusi di executor.
   - Gunakan API DataFrame/Spark SQL bawaan; hindari Python UDF baris-per-baris (gunakan built-in `pyspark.sql.functions` atau Pandas/Arrow vectorized UDF hanya bila benar-benar perlu).

2. **Pembacaan Paralel Terkendali & Pencegahan Small Files:**
   - Saat menarik database JDBC, wajib atur `partitionColumn`, `lowerBound`, `upperBound`, `numPartitions`, dan `fetchsize` secara terukur agar beban dibagi merata tanpa membanjiri koneksi OLTP sumber (batasi `numPartitions` sesuai kapasitas DB sumber).
   - Sebelum menulis ke Object Storage (Parquet/Iceberg/Delta), atur ukuran file output target sekitar **128 MB – 512 MB** per file menggunakan `coalesce`/`repartition` berbasis kunci partisi atau Adaptive Query Execution (AQE) untuk mencegah masalah *small files*.
   - Gunakan `partitionOverwriteMode="dynamic"` (atau `replaceWhere` pada Delta/Iceberg) saat menulis ulang partisi tanggal agar eksekusi ulang bersifat idempoten dan tidak menimpa partisi lain.

3. **Struktur Paket & Pengujian:**
   - Kemas kode job sebagai paket Python modular (`pyproject.toml`) yang diuji secara lokal memakai `pytest` dengan `SparkSession` lokal ber-fixture kecil.
   - Setiap job wajib menerima argumen CLI eksplisit (`--source`, `--resource`, `--start-at`, `--end-at`) dan mencatat metrik baris baca/tulis (`Accumulator` atau output count terukur) ke structured log.

<!-- checklist -->
- [ ] Pembacaan raw menggunakan `StructType` eksplisit (tanpa `inferSchema=True` di produksi) dan bebas dari `.collect()` / `.toPandas()` yang berisiko OOM driver
- [ ] Pembacaan JDBC menetapkan `partitionColumn`, `numPartitions`, dan `fetchsize` terukur serta penulisan memakai `dynamic` partition overwrite / `replaceWhere` yang idempoten
- [ ] Output file diatur mencegah *small files* (target 128–512 MB) dan tersedia unit test `pytest` lokal untuk logika ekstraksi/validasi

<!-- target: ops -->
## Operasional & Resource Guardrail: PySpark Cluster

1. **Alokasi Memori Driver/Executor & AQE:**
   - Tetapkan `spark.driver.memory`, `spark.executor.memory`, `spark.executor.memoryOverhead`, `spark.executor.cores`, serta batas maksimum executor (`spark.dynamicAllocation.maxExecutors`) secara eksplisit di setiap submit job.
   - Aktifkan Adaptive Query Execution (`spark.sql.adaptive.enabled=true`, `coalescePartitions.enabled=true`) untuk mengurangi risiko shuffle skew dan kehabisan memori.
2. **Isolasi Image, Dependency & Log Retensi:**
   - Pin versi Spark, Java, Python, dan konektor JAR (JDBC/S3/Iceberg) di dalam image/artifact build; **dilarang** mengunduh JAR dari internet publik saat runtime produksi (`--packages` on-the-fly).
   - Simpan event logs ke Spark History Server dengan kebijakan retensi terukur serta bersihkan direktori lokal/scratch shuffle agar disk node tidak penuh.

<!-- checklist -->
- [ ] Konfigurasi `driver/executor memory`, `memoryOverhead`, batas `maxExecutors`, dan AQE ditetapkan eksplisit per job
- [ ] Seluruh JAR konektor dan dependency di-bake ke image/artifact versi ter-pin tanpa unduhan runtime dari internet publik
