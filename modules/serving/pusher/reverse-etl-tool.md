---
id: serving/pusher/reverse-etl-tool
domain: serving
group: pusher
title: Reverse ETL Tool (Census / Hightouch / Airbyte)
description: Sinkronisasi terkelola dari mart DWH ke SaaS operasional (CRM, Marketing, Support, Webhook) menggunakan platform Reverse ETL dengan model kontrak, diff sync, dan trigger orkestrator.
order: 63
---

## Engine Push: Reverse ETL Tool

Platform Reverse ETL (Census, Hightouch, Airbyte Reverse ETL, atau sejenisnya) digunakan untuk menyinkronkan audiens, skor pelanggan, atau atribut operasional dari mart DWH ke alat SaaS pihak ketiga (CRM, email automation, ad platforms, helpdesk).

### Aturan Wajib (Do)

1. **Model Sumber Khusus Reverse ETL (`mart_retl_*`):** Arahkan koneksi Reverse ETL **hanya** ke tabel/view khusus di schema `serving` atau `mart_retl` yang memiliki primary key unik stabil, kolom yang sudah lolos Quality Gate, dan bebas kolom sensitif yang tidak diperlukan target SaaS.
2. **Trigger dari Orchestrator, Bukan Cron Internal Terpisah:** Nonaktifkan jadwal cron buta di dalam UI Reverse ETL; pemicuan sync **wajib dilakukan lewat API/operator Orchestrator** tepat setelah model mart DWH dan seluruh data test selesai hijau.
3. **Konfigurasi as-Code & Dry-Run Guard:** Simpan definisi sync, mapping field, dan aturan alert di Git (Git Sync / Terraform / CLI config) bila platform mendukungnya. Aktifkan *change-volume guard* (mis. hentikan sync jika jumlah record yang akan dihapus/diubah tiba-tiba melebihi ambang 20% populasi) untuk mencegah kerusakan data massal di CRM/SaaS.
4. **Mode Diff-Based Upsert & Penanganan Record Dihapus:** Gunakan mekanisme diff/bookkeeping bawaan Reverse ETL untuk hanya mengirim baris yang benar-benar berubah (menghemat kuota API SaaS), dan tetapkan kebijakan eksplisit untuk record yang hilang dari mart (mis. update status `is_active = false`, bukan hard-delete sembarangan).
5. **Audit & Penanganan Rejected Rows:** Pantau log baris gagal (*rejected records*) dari API SaaS setiap run; konfigurasikan alert bila rasio penolakan melewati ambang batas (mis. `> 1%`) agar error validasi field SaaS tidak diam-diam diabaikan.

### Larangan Keras (Don't)

- **Dilarang menulis logika SQL bisnis kompleks langsung di editor UI Reverse ETL** — semua transformasi wajib tetap berada di proyek DWH (Git-versioned).
- **Dilarang memberikan akses tulis/admin DWH** kepada akun service Reverse ETL (kecuali schema bookkeeping khusus milik platform Reverse ETL tersebut).
- **Dilarang mengaktifkan hard-delete otomatis ke CRM/SaaS produksi** tanpa ambang batas pengaman (*circuit breaker*).

<!-- checklist -->
- [ ] Koneksi Reverse ETL hanya membaca dari tabel/view kontrak khusus yang telah lulus Quality Gate DWH, tanpa logika bisnis tersembunyi di UI tool.
- [ ] Eksekusi Reverse ETL dipicu oleh Orchestrator (bukan cron internal terpisah) dan dilengkapi circuit breaker lonjakan perubahan/penghapusan record.
- [ ] Pemantauan *rejected records* dan alert kegagalan sync ke SaaS target aktif serta kredensial DWH mengikuti prinsip least-privilege.
