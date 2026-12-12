---
id: observability/_core
domain: observability
group: _core
title: "Standar Inti Observability & Instrumentasi Data"
description: "Aturan wajib instrumentasi run_id lintas tahap, structured JSON log dengan PII scrubbing, metrik minimum per tahap, dan format alert actionable."
order: 0
---

<!-- target: observability -->
## Prinsip Inti Observability Data (Anti Silent Data Failure)
Pipeline data yang sukses tanpa error tetap bisa gagal secara diam-diam (*silent failure*: 0 baris masuk, angka omzet turun 60%, data basi melewati SLA). Seluruh kode pipeline wajib mematuhi standar instrumentasi berikut:
- **Propagasi `run_id` / `correlation_id` Lintas Tahap:** setiap eksekusi dari Orchestrator wajib menghasilkan `run_id` unik yang diteruskan lewat env/argumen ke Ingestion (`_batch_id`), Warehouse (query comment/tag), dan Serving (`_synced_run_id`) sehingga seluruh jejak 1 siklus dapat ditelusuri end-to-end.
- **Structured JSON Logging Wajib:** gunakan logger JSON terstruktur (bukan `print()` mentah) dengan field konsisten: `timestamp_utc`, `level`, `service`, `domain`, `run_id`, `source_or_model`, `status`, `duration_ms`, dan metrik volume (`rows_read`, `rows_written`, `rows_quarantined`).
- **PII & Secret Scrubbing Mutlak:** dilarang mencetak token OAuth, API key, password DB, connection string, atau sampel record berisi PII (NIK, email, no HP, rekening) ke log, error tracker, maupun pesan alert.
- **Format Alert Actionable:** setiap notifikasi insiden wajib memuat minimal 5 elemen: `environment`, `severity` (`CRITICAL`/`WARNING`), `run_id`, nama pipeline/sumber/tabel terdampak beserta penyebab ringkas, dan tautan/langkah tindak lanjut (*runbook*).
- **Non-Blocking Instrumentation:** kegagalan menulis metrik atau mengirim alert tidak boleh mengkorupsi transaksi data utama (namun wajib tercatat sebagai warning operasional).

<!-- checklist -->
- [ ] Setiap tahap pipeline menerima dan mencatat run_id yang sama dalam structured JSON log
- [ ] Log, error tracker, dan pesan alert bebas dari secret, token, dan data PII mentah
- [ ] Pesan alert selalu menyertakan environment, severity, run_id, target terdampak, dan langkah tindak lanjut

<!-- target: orchestration -->
## Propagasi `run_id` dari Orchestrator
- Orchestrator wajib membangkitkan atau meneruskan `run_id` unik per eksekusi DAG/Asset ke seluruh container/task downstream (Ingestion, Warehouse, Quality Gate, Serving).
- Callback kegagalan dan SLA miss wajib menyertakan `run_id`, nama DAG/Asset, dan window eksekusi (`logical_date` / `start_at`..`end_at`).

<!-- checklist -->
- [ ] Orchestrator meneruskan run_id konsisten ke seluruh task downstream pada satu run
- [ ] Callback kegagalan menyertakan run_id dan rentang waktu eksekusi secara eksplisit
