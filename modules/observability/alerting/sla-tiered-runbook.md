---
id: observability/alerting/sla-tiered-runbook
domain: observability
group: alerting
title: "Alerting: SLA Freshness Miss, Severity Tiering & Runbook"
description: "Kebijakan alerting produksi bertingkat (Critical vs Warning) mencakup SLA/freshness miss, anti-alert-fatigue grouping, dan tautan runbook."
order: 41
conflicts:
  - observability/alerting/basic-webhook
---

<!-- target: observability -->
## Kebijakan Alerting Produksi: SLA, Tiering & Runbook
Mencegah *alert fatigue* sambil menjamin insiden bisnis kritis langsung tertangani sebelum jam kerja pengguna:
- **Pemisahan Severity Eksplisit:**
  - **Tier-1 Critical:** kegagalan atau SLA miss pada mart/serving utama, kegagalan rekonsiliasi finansial, disk >85%, atau isolasi keamanan/RLS → masuk kanal Critical / pager segera.
  - **Tier-2 Warning:** sumber sekunder terlambat, volume drift moderat, atau slow query non-kritis → masuk kanal Warning / ringkasan harian tanpa mengganggu jam tidur.
- **Anti-Alert-Fatigue (Grouping & Cooldown):** bila 1 sistem sumber down dan memicu 30 task paralel gagal, kelompokkan atau terapkan *cooldown/deduplication window* per `(source, alert_type)` agar tidak membanjiri kanal chat.
- **Wajib Tautan Runbook:** setiap rule alert Critical wajib menautkan langkah pemulihan di `OBSERVABILITY_SPEC.md` (termasuk prosedur rollback Serving `*_prev` bila diperlukan).

<!-- checklist -->
- [ ] Kanal alert terpisah tegas antara Tier-1 Critical dan Tier-2 Warning sesuai OBSERVABILITY_SPEC.md
- [ ] Mekanisme deduplication/grouping mencegah badai pesan saat satu sumber upstream down
- [ ] Setiap alert Critical menyertakan run_id, dampak bisnis, dan tautan langkah runbook

<!-- target: orchestration -->
## Integrasi SLA Miss & Tier Tag pada Orchestrator
- Setiap DAG/Asset wajib diberi tag tier (`tier-1` / `tier-2`) dan konfigurasi batas SLA/freshness policy agar orchestrator dapat memicu alert keterlambatan meskipun task masih berjalan atau belum mulai.
- Pastikan callback SLA miss memakai format pesan actionable dan kanal yang sesuai dengan tag tier-nya.

<!-- checklist -->
- [ ] Seluruh DAG/Asset kritis memiliki tag tier dan batas SLA/freshness policy eksplisit
- [ ] Callback SLA miss merutekan notifikasi sesuai severity tier tanpa spam berulang
