---
id: ingestion/pattern/sliding-window-resync
domain: ingestion
group: pattern
title: Sliding-Window / Delayed Re-sync (H-N Hari)
description: Pola tarik ulang mundur H-N hari untuk data yang lambat final (settlement, finance, rekonsiliasi, atribusi iklan) secara idempoten tanpa duplikasi
order: 52
---

## Pola Penarikan: Sliding-Window / Delayed Re-sync (H-N Hari)

Gunakan Sliding-Window Re-sync untuk entitas bisnis yang nilainya masih berubah atau baru final beberapa hari setelah tanggal kejadian (mis. settlement keuangan, retur/refund, penyesuaian ongkos/biaya, atau atribusi kampanye iklan):

1. **Definisi Jendela Mundur Eksplisit (`lookback_days = N`):**
   - Setiap siklus eksekusi menarik ulang rentang eksplisit `[logical_date - N hari, logical_date)` (mis. `H-7`, `H-14`, atau `H-30` sesuai SLA finalisasi sumber di `INGESTION_SPEC.md`).
   - Panjang jendela `lookback_days` wajib dikonfigurasi sebagai parameter eksplisit per `(source, resource_group)` (bukan magic number tersembunyi di tengah fungsi) agar mudah diaudit dan diubah bila SLA penyedia data berubah.
   - Pisahkan entitas sliding-window ke `resource_group` tersendiri (terutama pada `multi-cadence`) agar beban tarik ulang H-N hari tidak memperlambat penarikan near-realtime (mis. transaksi harian/15-menitan).

2. **Write Disposition Anti-Duplikat pada Rentang Tumpang Tindih:**
   - Karena rentang `H-N` hari akan ditarik berulang kali hingga N kali, **dilarang keras** melakukan `APPEND` mentah tanpa strategi overwrite atau deduplikasi yang terdefinisi jelas.
   - Pilih salah satu mekanisme yang tegas dan konsisten:
     - **Partition Overwrite per tanggal bisnis (`dt`)** pada seluruh tanggal dalam jendela `[D-N, D)` — paling bersih untuk dataset yang dipartisi tanggal kejadian/settlement.
     - **Staging + `MERGE` / Upsert** berdasarkan primary key stabil — wajib bila satu record dapat berpindah tanggal settlement atau berstatus mutasi berulang.
     - **Append-Only + Snapshot/Version Key** (`_ingested_at`, `_batch_id`) hanya bila audit histori setiap perubahan nilai sebelum finalisasi memang dibutuhkan (dengan kontrak dedup di DWH).

3. **Rekonsiliasi & Cutoff Finalisasi:**
   - Dokumentasikan batas keterlambatan maksimum (*cutoff*) di mana data dianggap final; sediakan perintah backfill rentang tanggal eksplisit (`--start-at`, `--end-at`) apabila ada penyesuaian akuntansi/koreksi di luar jendela `H-N`.
   - Catat rentang `window_from` dan `window_to` (serta jumlah baris baru vs terbarui jika `MERGE`) di structured log setiap kali re-sync selesai.

<!-- checklist -->
- [ ] Parameter `lookback_days` (`H-N`) terkonfigurasi eksplisit per `(source, resource_group)` sesuai aturan finalisasi data sumber
- [ ] Penulisan pada jendela tumpang tindih bersifat 100% idempoten (partition overwrite, staging+merge, atau append ber-versi dengan kontrak dedup) tanpa menggandakan metrik
- [ ] Tersedia mekanisme override rentang tanggal manual untuk koreksi di luar jendela `H-N` serta log mencatat `window_from` dan `window_to` tiap run
