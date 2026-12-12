---
id: ingestion/engine/cdc-engine
domain: ingestion
group: engine
title: CDC Engine (WAL / Binlog)
description: Change Data Capture berbasis log transaksi database (Debezium, Postgres Logical Replication, PeerDB, Cloud CDC) beserta proteksi ketat WAL/replication slot
order: 14
provides:
  - ingest:cdc-capable
---

<!-- target: ingestion -->
## Engine Ingestion: CDC Engine (WAL / Binlog)

Gunakan CDC Engine untuk menangkap perubahan baris (`INSERT`, `UPDATE`, `DELETE`) langsung dari log transaksi database sumber tanpa membebani query analitik pada OLTP:

1. **Prasyarat Skema Sumber & Konfigurasi Konektor:**
   - Setiap tabel yang direplikasi via CDC wajib memiliki **Primary Key** stabil; pada PostgreSQL, tetapkan `REPLICA IDENTITY DEFAULT` (atau `FULL` hanya bila payload `before` untuk seluruh kolom memang wajib dibutuhkan).
   - Daftar tabel wajib menggunakan **allowlist eksplisit** (`table.include.list` / publikasi terbatas); **dilarang** mereplikasi seluruh database tanpa seleksi.
   - Definisikan konfigurasi konektor (Debezium JSON, PeerDB mirror, atau Cloud CDC spec) secara deklaratif di Git dengan versi konektor di-pin.

2. **Initial Snapshot Aman & Event Envelope:**
   - Jalankan *initial snapshot* menggunakan mode non-blocking (`incremental` / `exported` snapshot atau dari read-replica/standby yang mendukung logical decoding) agar tidak menahan `ACCESS EXCLUSIVE` atau table lock panjang di OLTP produksi.
   - Pertahankan kolom metadata CDC secara eksplisit di lapisan raw: operasi (`_cdc_op`: `c`/`u`/`d`/`r`), posisi log (`_cdc_lsn` atau `_cdc_binlog_pos`), timestamp sumber (`_cdc_ts_ms` UTC), `_ingested_at`, dan penanda hapus (`_is_deleted`).
   - Pastikan handling **tombstone / delete event** tercatat jelas agar downstream DWH dapat menerapkan soft-delete atau SCD Type 2 secara akurat tanpa menyisakan *ghost records*.

3. **Heartbeat, Schema History & Idempotency:**
   - Aktifkan mekanisme **heartbeat table/query** berkala pada konektor CDC agar posisi LSN/offset tetap maju meskipun tabel target sedang tidak menerima trafik tulis.
   - Simpan topic/tabel *schema history* CDC secara persisten dan jangan pernah menghapusnya saat restart konektor.
   - Konsumen/loader downstream wajib memproses event secara idempoten (mengurutkan dan mendeduplikasi berdasarkan `(primary_key, _cdc_lsn / _cdc_ts_ms)`) karena pengiriman CDC bersifat *at-least-once*.

<!-- checklist -->
- [ ] Tabel CDC memakai allowlist eksplisit, memiliki Primary Key stabil, dan konfigurasi konektor (Debezium/PeerDB/Cloud CDC) tersimpan deklaratif di Git
- [ ] Initial snapshot menggunakan mode non-blocking yang aman bagi OLTP serta metadata CDC (`_cdc_op`, `_cdc_lsn`/`offset`, `_cdc_ts_ms`, `_is_deleted`) tersimpan di raw
- [ ] Heartbeat CDC aktif agar LSN terus maju dan pemrosesan downstream idempoten terhadap pengiriman *at-least-once*

<!-- target: ops -->
## Operasional & Proteksi Disk WAL/Binlog: CDC Engine

Kegagalan atau berhentinya konektor CDC dapat menyebabkan log transaksi OLTP menumpuk hingga disk database produksi penuh (*outage*). Terapkan pengaman wajib berikut:

1. **WAL / Replication Slot Disk Guard (Kritis):**
   - Pada PostgreSQL, wajib tetapkan **`max_slot_wal_keep_size`** pada batas aman (sesuai kapasitas disk sisa OLTP) agar replication slot yang macet tidak memenuhi disk utama hingga mematikan database produksi.
   - Pada MySQL, tetapkan **`binlog_expire_logs_seconds`** secara eksplisit agar binlog lama terhapus otomatis dan tidak menghabiskan storage.
   - Sediakan runbook pemulihan (re-snapshot / recreate slot) bila slot ter-invalidasi akibat melampaui batas `max_slot_wal_keep_size`.

2. **Monitoring Lag & Alerting Berjenjang:**
   - Pantau terus-menerus metrik: `replication_slot_lag_bytes` (atau binlog lag), `slot_active` (`active = false` harus segera memicu alert kritikal), `cdc_milliseconds_behind_source`, serta persentase penggunaan disk OLTP.
   - Pasang alert Warning (mis. lag > 500 MB atau > 5 menit) dan Critical (mis. slot tidak aktif > 2 menit atau disk OLTP > 80%).

3. **Kredensial & Isolasi Jaringan:**
   - Gunakan database role khusus CDC dengan prinsip *least privilege* (`REPLICATION` + `SELECT` hanya pada tabel allowlist), bukan superuser aplikasi.
   - Jalur replikasi wajib melalui jaringan privat/VPN dengan TLS aktif.

<!-- checklist -->
- [ ] Pengaman disk log transaksi aktif di OLTP (`max_slot_wal_keep_size` di PostgreSQL atau `binlog_expire_logs_seconds` di MySQL) beserta runbook re-snapshot
- [ ] Monitoring & alert aktif untuk status replication slot (`active=false`), ukuran lag WAL/binlog, dan disk usage OLTP
- [ ] Role database CDC memiliki hak akses minimum khusus replikasi pada tabel allowlist dan berjalan di jaringan privat ber-TLS
