---
id: orchestration/sla/sla-freshness-tiered
domain: orchestration
group: sla
title: Tiered SLA & Freshness Alerting
description: Pemantauan SLA jadwal, kesegaran aset (freshness miss), klasifikasi severity bertingkat (Critical vs Warning), dan deduplikasi anti-alert-fatigue.
order: 61
conflicts:
  - orchestration/sla/basic-failure-alert
---

## Kebijakan SLA & Alerting: Tiered SLA & Freshness

Selain kegagalan task eksplisit, pipeline dipantau terhadap **keterlambatan penyelesaian (SLA miss)** dan **kedaluwarsaan data (freshness miss)** dengan klasifikasi severity bertingkat dan mekanisme anti-alert-fatigue.

### 1. Klasifikasi Tier & Routing Severity
- **Tier 1 (`CRITICAL` / P1):** kegagalan pipeline inti bisnis/keuangan, Quality Gate blocking failure di Serving, atau SLA jam tayang dashboard utama terlewati -> kirim segera ke kanal insiden prioritas tinggi (PagerDuty/Opsgenie/Slack `@oncall`/Telegram urgent) disertai tautan runbook.
- **Tier 2 (`WARNING` / P2):** keterlambatan minor, retry berulang yang akhirnya sukses, quarantine/DLQ rate meningkat di atas ambang normal, atau aset non-kritis melewati target freshness -> kirim ke kanal monitoring harian (tanpa mengganggu tidur/paging).
- **Environment Routing:** alert dari `staging`/`dev` wajib diarahkan ke kanal terpisah dan tidak pernah mencemari kanal `prod` P1.

### 2. Pemantauan SLA & Freshness Miss
- Definisikan target SLA eksplisit di kode pipeline sesuai `docs/spec/ORCHESTRATION_SPEC.md` (mis. `daily_core_mart` selesai sebelum `00:30 UTC`, `orders_15m` max lag `<= 30 menit`).
- Pantau *silent failure* (job tidak terpicu sama sekali atau terjebak di antrean) melalui freshness check berkala terhadap `_synced_at` / tabel status materialisasi, bukan hanya mengandalkan `on_failure_callback` task.

### 3. Anti-Alert-Fatigue (Grouping & Cooldown)
- **Deduplikasi & Grouping:** saat 1 kegagalan upstream berdampak ke 20 task/aset downstream, kirim **1 alert akar masalah (root cause)** beserta jumlah aset terdampak, bukan 20 pesan terpisah.
- **Cooldown / Throttling:** untuk alert freshness atau sensor timeout berulang, terapkan jendela cooldown (mis. 30–60 menit per `(pipeline, alert_type)`) sampai status kembali pulih (*resolved notification*).
- **Payload Wajib + Sanitasi:** setiap alert memuat `severity`, `environment`, `pipeline/asset`, `window`, `sla_target`, `impacted_consumers`, tautan log & runbook, serta bebas dari kredensial/PII.

<!-- checklist -->
- [ ] Pipeline diklasifikasikan minimal menjadi severity `CRITICAL` (P1) dan `WARNING` (P2) dengan kanal routing terpisah antara `prod` dan `staging`.
- [ ] Tersedia pemantauan SLA & freshness miss (termasuk deteksi silent failure jika jadwal tidak berjalan) mengacu target di `ORCHESTRATION_SPEC.md`.
- [ ] Mekanisme grouping akar masalah dan cooldown aktif untuk mencegah badai notifikasi (alert fatigue), dengan payload tersanitasi dari secret/PII.
