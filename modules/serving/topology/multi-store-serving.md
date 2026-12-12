---
id: serving/topology/multi-store-serving
domain: serving
group: topology
title: Multi-Store (Polyglot) Serving
description: Distribusi hasil mart DWH ke lebih dari satu jenis Serving Store (misalnya PostgreSQL, ClickHouse, Redis, atau Object Storage) secara konsisten dan terisolasi.
order: 12
provides:
  - serving:dedicated
  - serving:multi-store
conflicts:
  - serving/topology/dedicated-serving-db
  - serving/topology/same-engine-serving-schema
---

## Topologi: Multi-Store (Polyglot) Serving

Hasil olahan DWH disalurkan ke beberapa jenis Serving Store sesuai karakteristik akses konsumen — misalnya PostgreSQL untuk relasional App/BI, ClickHouse untuk analitik sub-detik, Redis/Valkey untuk lookup key-value sub-ms, dan Object Storage untuk export batch.

### Aturan Wajib (Do)

1. **Single Source of Truth di DWH Mart:** Seluruh store target **wajib membaca dari mart DWH yang sama**. Dilarang membuat rantai baca bertingkat antar-store (mis. DWH → Postgres → Redis) kecuali memiliki alasan latensi yang terdokumentasi di `SERVING_SPEC.md`, karena rantai panjang mempersulit rekonsiliasi dan memicu drift.
2. **Matriks Kepemilikan Store Eksplisit:** Setiap tabel/dataset di `SERVING_SPEC.md` wajib menetapkan store targetnya, format kunci/skema, dan konsumennya. Jangan menduplikasi dataset identik ke dua store tanpa alasan pola akses yang berbeda.
3. **Isolasi Kegagalan Antar-Store:** Kegagalan push ke satu store (mis. Redis timeout atau S3 export gagal) tidak boleh merusak data yang sudah sukses di store lain, namun tetap harus dicatat di `serving_sync_status` per `(dataset, target_store)` dan memicu alert agar drift segera ditangani.
4. **Rekonsiliasi & Freshness Per Target Store:** Simpan status sinkronisasi dengan kunci gabungan `(dataset_name, target_store)` lengkap dengan `_synced_at` dan `source_batch_id` yang sama sehingga tim operasional langsung mengetahui bila satu store tertinggal dari store lainnya.
5. **Kontrak Identik untuk Metrik Bersama:** Bila metrik KPI yang sama hadir di dua store (mis. ringkasan harian di PostgreSQL dan cache di Redis), nilai angka, pembulatan, dan definisi zona waktu bisnis wajib 100% identik karena berasal dari satu mart DWH.

### Larangan Keras (Don't)

- **Dilarang menghitung ulang logika bisnis berbeda** di masing-masing skrip pusher antar-store.
- **Dilarang menganggap push selesai sukses** bila salah satu store target gagal atau melakukan partial write tanpa status error yang eksplisit.
- **Dilarang menggabungkan kredensial semua store** ke dalam satu secret blob tanpa pemisahan per job/target.

<!-- checklist -->
- [ ] Setiap Serving Store menarik data dari mart DWH yang sama (Single Source of Truth) tanpa rantai sinkronisasi berjenjang yang tidak perlu.
- [ ] Metadata status sync dan `_synced_at` dilacak per kombinasi `(dataset_name, target_store)` dengan `source_batch_id` yang seragam.
- [ ] Kegagalan push pada satu store terisolasi dengan baik, tidak merusak store lain, dan menghasilkan alert eksplisit untuk mencegah drift.
