---
id: serving/store/redis-valkey
domain: serving
group: store
title: Redis / Valkey Serving Store
description: Standar key-value serving sub-milidetik (lookup, leaderboard, online feature store) dengan namespacing key, TTL wajib, pipelining, atomic pointer swap, dan proteksi operasional.
order: 52
provides:
  - serving-store:redis
---

<!-- target: serving -->

## Serving Store: Redis / Valkey

Redis atau Valkey digunakan sebagai Serving Store in-memory untuk akses baca sub-milidetik seperti profil fitur ML online (*feature store*), leaderboard/ranking, ringkasan KPI berfrekuensi sangat tinggi, atau lookup entitas kunci.

### Aturan Wajib (Do)

1. **Konvensi Penamaan Key & Versi:** Setiap key wajib menggunakan namespace terstruktur `<env>:<domain>:<entity>:<version>:<id>` (contoh: `prod:serving:customer_score:v1:10293`) agar aman terhadap tabrakan key, mudah diaudit, dan mendukung rotasi versi tanpa konflik.
2. **TTL Wajib di Setiap Key:** Setiap key hasil sync **wajib memiliki TTL** (mis. `2x`–`3x` interval jadwal push) atau mekanisme versi pointer (`active_version`) agar data basi/yatim (*ghost keys*) otomatis kedaluwarsa saat entitas dihapus dari mart DWH.
3. **Pipelining & Batching Wajib:** Tulis data ke Redis/Valkey menggunakan `pipeline()` dalam batch `500`–`2.000` perintah per round-trip (atau `MSET`/`HSET` batch) — bukan perintah satu per satu dalam loop sinkron.
4. **Atomic Swap untuk Dataset Kolektif (Leaderboard / Lookup Set):** Untuk Sorted Set, Hash besar, atau seluruh snapshot namespace:
   - Tulis ke key staging (`<key>:next` atau prefix versi baru `v<batch_id>`).
   - Validasi jumlah elemen (`ZCARD`/`HLEN`) terhadap mart DWH.
   - Lakukan `RENAME <key>:next <key>` secara atomik atau ubah pointer key aktif `SET <dataset>:active_version <batch_id>`, lalu pasang TTL pendek pada versi lama untuk instant rollback.
5. **Metadata Freshness Terpisah:** Simpan key metadata `<env>:serving:meta:<dataset>` berisi `last_synced_at` (UTC ISO-8601), `batch_id`, dan `item_count` agar aplikasi dapat mendeteksi cache stale dan menerapkan fallback aman.
6. **Payload Ringkas & Tipe Serialisasi Konsisten:** Gunakan `HASH` (field datar) atau JSON/MessagePack terkompresi ringkas; pastikan angka uang disimpan sebagai string desimal atau integer minor-unit, bukan float biner.

### Larangan Keras (Don't)

- **Dilarang menjalankan `FLUSHDB`, `FLUSHALL`, atau `KEYS *`** di lingkungan produksi (memblokir event loop single-threaded Redis/Valkey). Gunakan `SCAN` hanya untuk audit terbatas.
- **Dilarang menulis key serving tanpa TTL** atau tanpa strategi pembersihan versi lama (memicu kebocoran memori hingga OOM).
- **Dilarang menyimpan payload raksasa (> 1 MB per key)** atau jutaan baris mentah yang seharusnya dilayani oleh database relasional/columnar.

<!-- checklist -->
- [ ] Seluruh key Redis/Valkey mengikuti namespace terstruktur dengan versi dan dilengkapi TTL wajib atau rotasi versi pointer.
- [ ] Penulisan batch menggunakan `pipeline()`/batch command dan dataset kolektif diperbarui lewat staging key + `RENAME`/pointer swap atomik.
- [ ] Tidak ada penggunaan `KEYS *`, `FLUSHDB`, atau `FLUSHALL` di kode pusher maupun konsumen.

<!-- target: ops -->

## Operasional & Keamanan Redis / Valkey Serving

Karena Redis/Valkey berjalan di memori dan single-threaded untuk eksekusi perintah, konfigurasi batas memori, kebijakan eviksi, ACL, dan isolasi jaringan wajib dikunci sejak awal.

### Aturan Wajib (Do)

1. **Isolasi Jaringan & Autentikasi ACL:** Port `6379` **dilarang** di-bind ke `0.0.0.0`. Akses hanya di jaringan privat/Docker internal dengan TLS (untuk koneksi lintas-host) dan Redis ACL terpisah:
   - User `serving_writer`: izin tulis terbatas pada prefix namespace serving terkait, **blokir** perintah berbahaya (`FLUSHALL`, `FLUSHDB`, `CONFIG`, `SHUTDOWN`, `DEBUG`).
   - User `app_reader`: strictly `+@read -@write -@dangerous` pada prefix namespace yang relevan.
2. **Batas `maxmemory` & Kebijakan Eviksi Eksplisit:** Wajib set `maxmemory` di bawah batas RAM container (`mem_limit` Docker minimal 25% lebih besar dari `maxmemory` untuk overhead fork/buffer) dan pilih `maxmemory-policy` sesuai sifat data:
   - `volatile-ttl` / `allkeys-lru` untuk cache yang boleh ter-eviksi dengan fallback ke Serving DB.
   - `noeviction` + alert memori agresif (`> 75%`) jika hilangnya key akan merusak fitur online.
3. **Strategi Persistensi Sesuai Kebutuhan:** Karena Redis Serving dapat dibangun ulang dari DWH, nonaktifkan AOF berat bila tidak dibutuhkan atau gunakan RDB snapshot ringan agar tidak memicu *fork latency spike*, sambil menyediakan perintah re-hydrate cepat dari DWH.
4. **Monitoring Memori, Eviksi & Slowlog:** Pantau `used_memory_ratio`, `evicted_keys`, `connected_clients`, hit ratio, dan `SLOWLOG` secara rutin.

### Larangan Keras (Don't)

- **Dilarang menjalankan Redis/Valkey tanpa autentikasi/ACL** atau dengan port `6379` terbuka ke publik.
- **Dilarang membiarkan `maxmemory` tak terbatas** sehingga proses dihentikan paksa oleh OOM-killer kernel.

<!-- checklist -->
- [ ] Redis/Valkey berjalan di jaringan privat dengan ACL terpisah (`serving_writer` vs `app_reader`) dan perintah destruktif (`FLUSHALL`, `CONFIG`, `KEYS`) diblokir.
- [ ] `maxmemory`, `maxmemory-policy`, dan `mem_limit` container dikonfigurasi selaras dengan alert utilisasi memori > 75%.
- [ ] Prosedur re-hydrate cepat dari mart DWH tersedia dan `SLOWLOG` / metrik eviksi dipantau.
