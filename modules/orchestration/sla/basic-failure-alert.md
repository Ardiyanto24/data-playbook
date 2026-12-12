---
id: orchestration/sla/basic-failure-alert
domain: orchestration
group: sla
title: Basic Failure Alerting
description: Notifikasi otomatis saat task atau pipeline gagal melalui webhook Slack, Telegram, atau Email dengan konteks diagnostik ringkas dan bebas secret.
order: 60
conflicts:
  - orchestration/sla/sla-freshness-tiered
---

## Kebijakan SLA & Alerting: Basic Failure Alert

Setiap kegagalan pipeline wajib memicu notifikasi otomatis ke kanal operasional tim (Slack / Telegram / Email / Webhook) agar insiden tidak luput tanpa diketahui.

### Aturan Wajib Payload & Mekanisme Alert
- **Hanya Kirim Setelah Retry Habis:** konfigurasikan callback alert pada kegagalan final (bukan setiap retry percobaan pertama yang berhasil pulih otomatis) untuk menghindari kebisingan (*noise*).
- **Konteks Diagnostik Minimum dalam Pesan Alert:** setiap notifikasi wajib memuat:
  - `environment` (`staging` / `prod`)
  - `pipeline_id` & `task_id` / `asset_key`
  - `window` (`logical_date` / `partition_key`) & `run_id`
  - Ringkasan pesan error (maks ~500 karakter) + tautan langsung ke halaman log/UI orchestrator.
- **Anti-Secret Leakage di Alert:** sanitasi pesan error sebelum dikirim ke chat/email — pastikan token API, password DSN, atau nilai PII tidak pernah muncul dalam teks notifikasi.
- **Fallback Bila Kanal Alert Gagal:** pengiriman webhook wajib memiliki timeout pendek (mis. 5–10 detik) dan dibungkus `try/except` terpisah agar kegagalan webhook tidak menutupi log error utama pipeline.

<!-- checklist -->
- [ ] Seluruh pipeline produksi memasang failure callback yang hanya menembakkan alert setelah retry final habis.
- [ ] Payload alert menyertakan environment, pipeline/task ID, window/partisi, run ID, ringkasan error, dan link log.
- [ ] Pesan alert tersanitasi dari kredensial/PII dan webhook pengirim memiliki timeout eksplisit.
