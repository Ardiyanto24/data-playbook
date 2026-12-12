---
id: observability/data-signals/freshness-sla
domain: observability
group: data-signals
title: "Data Signal: Freshness & SLA Jam Tayang"
description: "Pemantauan keterlambatan kedatangan data di Raw, penyelesaian Mart, dan kesegaran Serving terhadap target SLA di OBSERVABILITY_SPEC.md."
order: 30
---

## Pemantauan Sinyal Freshness & SLA
Mendeteksi data yang berhenti mengalir (*stale*) meskipun tidak ada task yang gagal secara eksplisit:
- **Dua Jenis Freshness Wajib Dibedakan:**
  1. *Execution Freshness:* kapan terakhir pipeline selesai jalan (`_synced_at` / `last_success_at`).
  2. *Data-Time Freshness:* `MAX(event_at / updated_at)` di dalam tabel (pipeline bisa jalan tiap 15 menit, tapi kalau API sumber mengembalikan 0 baris baru selama 4 jam, *data-time freshness* langsung menangkapnya!).
- **Evaluasi Terhadap Target SLA:** bandingkan keterlambatan aktual terhadap ambang Warning/Critical yang didefinisikan di `OBSERVABILITY_SPEC.md` (mis. sebelum jam kerja bisnis).

<!-- checklist -->
- [ ] Pemantauan memeriksa baik waktu eksekusi terakhir maupun MAX(event_at) isi tabel
- [ ] Ambang Warning dan Critical kesegaran mengacu langsung ke matriks SLA di OBSERVABILITY_SPEC.md
