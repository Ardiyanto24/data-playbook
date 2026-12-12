---
id: observability/alerting/basic-webhook
domain: observability
group: alerting
title: "Alerting: Basic Failure Webhook (Slack / Telegram / Email)"
description: "Notifikasi kegagalan pipeline dasar ke satu kanal webhook/chat dengan format pesan ringkas ber-run_id tanpa sistem eskalasi kompleks."
order: 40
conflicts:
  - observability/alerting/sla-tiered-runbook
---

<!-- target: observability -->
## Kebijakan Alerting Dasar (Webhook Kegagalan)
Cocok untuk proyek kecil–menengah atau solo DE yang membutuhkan notifikasi cepat tanpa beban setup on-call kompleks:
- **Pemicu Wajib:** setiap kegagalan task final (setelah retry habis), kegagalan Quality Gate, atau kegagalan push Serving wajib mengirim pesan ke kanal webhook (Slack/Telegram/Discord/Email).
- **Format Ringkas Actionable:** sertakan `env`, nama pipeline/resource, `run_id`, pesan error ter-scrub (tanpa secret/PII), dan timestamp UTC/WIB.
- **Anti-Spam Minimum:** jangan mengirim alert pada setiap percobaan retry sementara; kirim hanya saat percobaan terakhir gagal (*final failure*).

<!-- checklist -->
- [ ] Alert webhook hanya dikirim pada kegagalan final (bukan setiap retry transien)
- [ ] Pesan webhook memuat env, pipeline, run_id, dan ringkasan error bebas secret/PII

<!-- target: orchestration -->
## Hook Alert Webhook pada Orchestrator
- Pasang callback kegagalan (`on_failure_callback` / sensor failure hook) di level default DAG/Flow sehingga tidak ada pipeline baru yang terlewat tanpa notifikasi.

<!-- checklist -->
- [ ] Callback kegagalan webhook terpasang sebagai default di seluruh DAG/Asset/Flow
- [ ] URL webhook disimpan di secret/connection orchestrator, bukan di-hardcode di kode DAG
