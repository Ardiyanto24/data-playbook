---
id: consumption/targets/bi-cloud-enterprise
domain: consumption
group: targets
title: BI Tools Cloud / Enterprise (Looker Studio / Power BI / Tableau)
description: Standar integrasi BI Cloud/Enterprise mencakup penyelarasan jadwal refresh/extract dengan jadwal push Serving, konektivitas aman (gateway/private link/service account), dan optimasi biaya query.
order: 31
---

## Target Konsumen: BI Tools Cloud / Enterprise

Integrasi dengan BI Cloud atau Enterprise (Looker Studio, Power BI Service, Tableau Cloud/Server, Looker) membutuhkan penyelarasan jadwal *extract/refresh* dengan pipeline Serving, keamanan jalur konektivitas cloud-ke-serving, serta perlindungan biaya dan kuota query.

### Aturan Wajib (Do)

1. **Penyelarasan Jadwal Refresh/Extract dengan Push Serving:**
   - Untuk mode **Import / Extract** (Power BI Dataset, Tableau Extract, Looker Studio Extract): **wajib** picu refresh lewat REST API BI dari Orchestrator tepat setelah push Serving selesai sukses, atau jadwalkan dengan buffer aman setelah SLA push Serving (bukan jam acak yang berbenturan dengan window push).
   - Untuk mode **DirectQuery / Live Connection**: pastikan tabel Serving yang dihubungkan sudah pra-agregasi, terpartisi, dan memiliki cache/BI Engine (pada BigQuery) agar tidak memicu lonjakan biaya scan setiap interaksi filter pengguna.
2. **Konektivitas Aman Tanpa Membuka DB ke Publik:**
   - Bila terhubung ke Serving DB self-hosted/privat: gunakan **On-Premises Data Gateway** (Power BI), **Tableau Bridge**, **Private Link / VPC Peering / Cloud SQL Auth Proxy**, atau IP allowlist ketat + mTLS/SSL — dilarang membuka port `5432` ke `0.0.0.0/0`.
   - Bila terhubung ke Cloud DWH (BigQuery/Snowflake): gunakan dedicated **Service Account / Key-Pair Auth** khusus BI (`bi_cloud_reader`) dengan hak `SELECT` terbatas pada dataset `serving` dan quota biaya/resource monitor terpisah.
3. **Kontrak Skema & Field Naming Ramah BI:** Pastikan nama kolom di view `serving` stabil, konsisten `snake_case`, tipe data eksplisit (angka uang bertipe numerik desimal, tanggal bertipe `DATE` bukan string format lokal), dan perubahan skema melalui pola expand-contract agar refresh extract Power BI/Tableau tidak mendadak patah (*schema refresh failure*).
4. **Tampilkan Indikator Freshness & Waktu Refresh Extract:** Bedakan secara jelas di dashboard antara waktu data di Serving (`_synced_at`) dan waktu refresh extract BI terakhir agar pemangku kepentingan segera mendeteksi bila pipeline Serving atau refresh extract BI tertunda.
5. **Kendalikan Biaya & Concurrency DirectQuery:** Batasi jumlah visual per halaman dashboard (hindari > 10–12 visual berat dalam satu tab DirectQuery yang menembak 12 query serentak ke Serving/DWH pada setiap klik slicer).

### Larangan Keras (Don't)

- **Dilarang membuka port Serving DB ke internet publik (`0.0.0.0/0`)** demi mempermudah koneksi Looker Studio/Power BI/Tableau Cloud.
- **Dilarang menjadwalkan extract refresh BI berbarengan dengan jadwal transformasi/swap puncak** tanpa trigger terkoordinasi.
- **Dilarang menumpuk logika transformasi berat di Power Query (M) / Tableau Prep / Calculated Fields kompleks** yang seharusnya sudah diselesaikan di mart DWH.

<!-- checklist -->
- [ ] Jadwal refresh/extract BI Cloud diselaraskan atau dipicu lewat API setelah push Serving selesai sukses, serta menampilkan `_synced_at`.
- [ ] Koneksi BI Cloud ke Serving/DWH menggunakan gateway/private link/service account terisolasi dengan TLS (nol port DB publik `0.0.0.0/0`).
- [ ] Tabel yang dihubungkan ke DirectQuery/Live Connection sudah pra-agregasi/terpartisi dan terlindungi guardrail biaya serta timeout.
