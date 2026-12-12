---
id: consumption/targets/bi-self-hosted
domain: consumption
group: targets
title: BI Tools Self-Hosted (Metabase / Superset / Grafana)
description: Standar integrasi, performa query, caching, manajemen definisi dashboard, dan operasional keamanan untuk BI Tools self-hosted di jaringan privat.
order: 30
---

<!-- target: consumption -->

## Target Konsumen: BI Tools Self-Hosted (Metabase / Superset / Grafana)

BI Tool self-hosted (Metabase, Apache Superset, atau Grafana) berjalan di infrastruktur sendiri dan terhubung ke Serving Store melalui jaringan privat.

### Aturan Wajib (Do)

1. **Koneksi Khusus `bi_reader` & Curated Schema:** Daftarkan hanya schema `serving` / `bi` (bukan `raw`/`staging`/`public`) menggunakan role `bi_reader` read-only dengan `statement_timeout` (mis. `20s`–`30s`) dan `CONNECTION LIMIT` terukur.
2. **Pra-Agregasi Mart untuk Chart Utama:** Dashboard eksekutif/operasional yang dibuka sering **wajib membaca tabel mart pra-agregasi** di Serving, bukan menjalankan join 5+ tabel transaksi mentah + `DISTINCT COUNT` berat langsung di editor SQL BI.
3. **Filter Tanggal Default & Anti-Auto-Refresh Agresif:**
   - Setiap dashboard wajib memiliki filter rentang tanggal default yang wajar (mis. 7 atau 30 hari terakhir), bukan "All Time".
   - Aktifkan query result caching di BI Tool selaras dengan interval push Serving (mis. TTL 15 menit untuk grup intraday, 1 jam/harian untuk KPI harian), dan hindari auto-refresh `< 1 menit` pada dashboard analitik batch.
4. **Indikator Freshness di Header Dashboard:** Tambahkan satu kartu/widget standar `Last Updated` di setiap dashboard utama yang membaca `MAX(last_synced_at)` dari `serving.v_sync_status` agar pengguna bisnis langsung melihat kesegaran data.
5. **Anti Logic-Drift di SQL BI:** Dilarang menulis rumus KPI kompleks (seperti rumus margin bersih, atribusi, atau konversi kurs) secara terpisah di dalam kartu/chart BI; pindahkan rumus tersebut ke model mart DWH agar konsisten lintas dashboard.

### Larangan Keras (Don't)

- **Dilarang mengaktifkan fitur *SQL write/action* atau kredensial tulis** pada koneksi BI Tool ke Serving DB.
- **Dilarang membiarkan jadwal *metadata sync / field fingerprint scan* BI Tool berjalan agresif setiap jam** terhadap seluruh tabel besar (memicu full scan tidak perlu); atur ke jadwal harian/ringan atau nonaktifkan fingerprinting pada kolom teks besar.
- **Dilarang membuat dashboard penting hanya tersimpan di kepala/draf pribadi** tanpa organisasi folder/collection resmi dan review definisi metrik.

<!-- checklist -->
- [ ] BI Tool self-hosted terhubung menggunakan role `bi_reader` read-only terbatas pada schema `serving`/`bi` dengan jadwal metadata scan ringan.
- [ ] Setiap dashboard utama memiliki filter rentang tanggal default, query caching selaras jadwal push, dan widget kesegaran data (`_synced_at`).
- [ ] Rumus KPI inti berada di mart DWH (bukan diduplikasi berbeda-beda di query SQL tiap chart BI).

<!-- target: ops -->

## Operasional & Keamanan BI Tools Self-Hosted

Instance BI Tool self-hosted memiliki metadata database sendiri dan sering menjadi gerbang akses bagi pengguna bisnis non-teknis, sehingga wajib diamankan dan di-backup secara terpisah dari Serving DB.

### Aturan Wajib (Do)

1. **Metadata DB Terpisah & Di-Backup Rutin:** Simpan metadata aplikasi BI (definisi chart, dashboard, user, permission — mis. `metabase_app_db` atau `superset_meta`) di database/schema terpisah dari Serving DB (dilarang memakai SQLite/H2 bawaan di produksi!) dan sertakan dalam jadwal backup harian + uji restore.
2. **Akses HTTPS via Reverse Proxy + SSO/RBAC:**
   - Ekspos UI BI hanya melalui reverse proxy HTTPS (Caddy/Nginx) dengan domain internal/VPN atau autentikasi kuat (SSO/OAuth2/MFA).
   - Nonaktifkan public link/embed tanpa token signed bila data bersifat internal rahasia.
   - Terapkan RBAC per grup/departemen agar pengguna hanya melihat collection/dashboard yang relevan.
3. **Isolasi Resource Container:** Tetapkan `mem_limit` dan `cpus` eksplisit (terutama JVM `JAVA_OPTS=-Xmx...` pada Metabase atau worker Gunicorn/Celery pada Superset) serta log rotation Docker agar lonjakan export CSV/PDF dari BI tidak memicu OOM pada VPS.
4. **Enkripsi Secret & Connection Key:** Simpan encryption key metadata BI (`MB_ENCRYPTION_SECRET_KEY`, `SUPERSET_SECRET_KEY`) di secret manager / `.env.prod` (`chmod 600`), terpisah dari kode Git dan tidak pernah dicetak ke log.

### Larangan Keras (Don't)

- **Dilarang menjalankan Metabase dengan database H2 embedded atau Superset dengan SQLite** di lingkungan produksi.
- **Dilarang mengekspos port default BI (`3000`/`8088`) langsung ke internet tanpa TLS** dan reverse proxy.

<!-- checklist -->
- [ ] BI Tool self-hosted menggunakan metadata DB produksi terpisah (bukan H2/SQLite) yang tercakup dalam jadwal backup rutin.
- [ ] UI BI hanya dapat diakses lewat HTTPS reverse proxy dengan autentikasi kuat/RBAC, tanpa public link tidak terkontrol.
- [ ] Container BI memiliki batas resource (`mem_limit`, `cpus`, JVM/worker limit) dan encryption secret key tersimpan aman di luar Git.
