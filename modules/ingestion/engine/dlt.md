---
id: ingestion/engine/dlt
domain: ingestion
group: engine
title: dlt (data load tool)
description: Pipeline Extract-Load menggunakan library Python dlt dengan pengelolaan state/watermark, write disposition idempoten, dan kontrol skema eksplisit
order: 11
provides:
  - ingest:python
  - ingest:code
---

## Engine Ingestion: `dlt` (data load tool)

Gunakan `dlt` secara disiplin agar state, normalisasi, dan evolusi skema tetap terkendali di produksi:

1. **Struktur Source, Resource & Penamaan Stabil:**
   - Definisikan `@dlt.source` per sistem sumber dan `@dlt.resource` per entitas/endpoint dengan nama eksplisit (`name="..."`, `table_name="..."`) dalam `snake_case`.
   - Tetapkan `pipeline_name` dan `dataset_name` secara deterministik dan konsisten per `(source, resource_group)` agar state `dlt` di destination tidak terpecah atau saling menimpa antar-job.
   - Setiap resource wajib menghasilkan data secara streaming (`yield` per halaman/chunk), bukan mengumpulkan seluruh respons ke memori sebelum `yield`.

2. **Kontrol Write Disposition, Primary Key & Incremental State:**
   - Wajib deklarasikan `write_disposition` secara eksplisit di setiap `@dlt.resource` (`"replace"`, `"merge"`, atau `"append"`); jangan mengandalkan default implisit tanpa alasan tertulis.
   - Untuk `"merge"`, wajib tetapkan `primary_key` (dan `merge_key` bila berpartisi tanggal) agar `dlt` tidak jatuh ke full scan atau duplikasi.
   - Gunakan `dlt.sources.incremental(cursor_path, initial_value=...)` (atau parameter window eksplisit untuk backfill) dan pastikan **destination-backed state** aktif sehingga state tidak hilang saat container ephemeral berhenti.
   - Untuk kolom audit standar `_ingested_at`, `_source`, `_resource`, `_batch_id`, tambahkan di transformer/resource atau petakan secara konsisten terhadap metadata bawaan `dlt` (`_dlt_load_id`) sesuai kontrak proyek.

3. **Kontrol Skema, Normalisasi & Anti-Bloat:**
   - Konfigurasikan `schema_contract` secara eksplisit pada `@dlt.source`/`@dlt.resource` agar selaras dengan kebijakan schema drift proyek (`freeze` untuk fail-fast, `evolve` untuk auto-evolve, atau simpan payload mentah bertipe `json` untuk raw-json-envelope).
   - Atur `max_table_nesting` (mis. `0` atau `1`) pada resource API ber-JSON dalam agar `dlt` tidak meledakkan puluhan child table otomatis yang tidak terduga di raw schema.
   - Simpan ekspor skema/konfigurasi non-rahasia (`config.toml`) di Git; **dilarang keras** meng-commit `.dlt/secrets.toml` — injeksikan seluruh kredensial lewat environment variable konvensi `dlt` (`SOURCES__*`, `DESTINATION__*`).

4. **Memori, Staging & Pembersihan Load Package:**
   - Atur `DATA_WRITER__BUFFER_MAX_ITEMS` dan `EXTRACT__WORKERS` / `NORMALIZE__WORKERS` sesuai batas RAM container agar fase normalize/load tidak memicu OOM.
   - Periksa objek `LoadInfo` hasil `pipeline.run(...)` (`load_info.raise_on_failed_jobs()`) dan log ringkasan baris, load ID, serta metrik durasi ke structured log.

<!-- checklist -->
- [ ] Setiap `@dlt.resource` menetapkan `name`, `write_disposition`, serta `primary_key`/`merge_key` (untuk `merge`) secara eksplisit dan melakukan `yield` secara streaming
- [ ] State incremental tersimpan di destination (bukan hanya disk lokal ephemeral) dengan `pipeline_name` unik per `(source, resource_group)`
- [ ] `schema_contract` dan `max_table_nesting` dikonfigurasi eksplisit agar selaras dengan kebijakan schema drift proyek dan mencegah ledakan child table tak terkendali
- [ ] `.dlt/secrets.toml` masuk `.gitignore`, seluruh kredensial diinjeksi via env variable, dan `load_info.raise_on_failed_jobs()` dipanggil setelah setiap run
