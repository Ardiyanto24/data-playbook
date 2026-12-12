---
id: bridges/contract/contract-enforced
domain: bridge
group: contract
title: "Data Contract: Enforced End-to-End (CI-Gated)"
description: File kontrak eksplisit (YAML/JSON Schema/dbt Model Contracts + OpenAPI) pada setiap batas domain; perubahan breaking diblokir otomatis di CI sampai tersedia versi baru (v2) dan masa transisi.
order: 31
conflicts:
  - bridges/contract/contract-pragmatic
---

<!-- target: ingestion -->
## Data Contract: Enforced (Ingestion)

Setiap sumber yang masuk ke platform data terikat file kontrak skema eksplisit di direktori `contracts/ingestion/<source>_<resource>.yaml` (atau JSON Schema) sebagai *single source of truth*.

### Aturan Enforced Contract di Ingestion
- **Validasi Runtime terhadap File Kontrak:** extractor wajib memuat definisi kontrak resmi untuk memvalidasi tipe kolom, nullability, format timestamp, dan field wajib sebelum meloloskan batch ke landing/raw.
- **No Uncontracted Breaking Change:** perubahan tipe data atau hilangnya field wajib di sumber langsung memicu kegagalan terklasifikasi (`ContractViolationError`) + alert ke pemilik sumber/produser data — tidak boleh diam-diam di-cast sembarangan.

<!-- checklist -->
- [ ] Setiap resource Ingestion terikat file kontrak eksplisit di `contracts/ingestion/` yang divalidasi saat runtime.
- [ ] Pelanggaran kontrak skema sumber langsung memunculkan error terklasifikasi (`ContractViolationError`) dan alert ke produser data.

<!-- target: warehouse -->
## Data Contract: Enforced (Warehouse)

Seluruh tabel Mart/Gold dan antarmuka lintas-domain DWH wajib mengaktifkan kontrak model yang ditegakkan pada level engine (`dbt` Model Contracts `enforced: true`, SQLMesh audits, atau skema eksplisit tervalidasi).

### Aturan Enforced Contract di Warehouse
- **Model Contracts Aktif (`enforced: true`):** setiap model publik di Mart/Gold wajib mendeklarasikan seluruh nama kolom, `data_type` persis, serta constraint (`not_null`, `primary_key`) dalam YAML model/kontrak sehingga build gagal seketika bila query SQL menghasilkan tipe/nama kolom berbeda.
- **Model Versioning untuk Perubahan Breaking:** perubahan breaking (drop kolom, rename kolom, ubah semantik metrik, atau persempit tipe data) **dilarang** menimpa model aktif secara langsung — wajib terbitkan versi baru (`fct_orders_v2` / `v: 2`) sambil mempertahankan `v1` selama masa transisi (*deprecation window*).

```yaml
# Contoh dbt model contract enforced pada Mart publik
models:
  - name: fct_orders
    latest_version: 2
    config:
      contract:
        enforced: true
    columns:
      - name: order_id
        data_type: varchar
        constraints:
          - type: not_null
      - name: net_amount
        data_type: numeric(18, 2)
        constraints:
          - type: not_null
    versions:
      - v: 1
        deprecation_date: 2026-06-01
      - v: 2
```

<!-- checklist -->
- [ ] Seluruh tabel Mart publik mengaktifkan model contract (`enforced: true`) dengan deklarasi kolom, tipe data, dan constraint eksplisit.
- [ ] Perubahan breaking pada Mart publik selalu diterbitkan melalui versioning (`v1`/`v2`) dengan `deprecation_date` tertulis.

<!-- target: serving -->
## Data Contract: Enforced (Serving)

Skema Serving terikat langsung ke file kontrak di `contracts/serving/` dan dipublikasikan dengan versi eksplisit.

### Aturan Enforced Contract di Serving
- **DDL Sinkron Kontrak:** migrasi DDL Serving dan skrip push wajib lolos verifikasi kesesuaian kolom & tipe terhadap file kontrak `contracts/serving/<table_name>.yaml` sebelum swap.
- **Dukungan Dual-Version Selama Transisi:** selama masa deprecation, Serving melayani kedua versi (`v1` dan `v2`, mis. via dua view/tabel versi) sehingga aplikasi dan BI dapat bermigrasi tanpa downtime serempak.

<!-- checklist -->
- [ ] Skema tabel/view Serving terverifikasi identik terhadap definisi kontrak di `contracts/serving/` sebelum swap.
- [ ] Perubahan breaking Serving menyediakan versi `v1` dan `v2` secara paralel sepanjang masa transisi.

<!-- target: consumption -->
## Data Contract: Enforced (Consumption)

Setiap konsumen (App/BI) terikat pada versi kontrak eksplisit (`serving.v1_*` atau `/api/v1/...`) dan terdokumentasi sebagai consumer resmi pada metadata kontrak.

### Aturan Enforced Contract di Consumption
- **Pinned Contract Version:** aplikasi dan dashboard BI wajib menunjuk versi eksplisit (`v1`/`v2`), bukan alias tanpa versi yang diam-diam bisa berubah bentuk.
- **OpenAPI Breaking-Change Guard:** untuk `data-api-openapi`, file `openapi.yaml` adalah kontrak wajib; klien/SDK dan handler server harus terverifikasi serasi dengan spesifikasi OpenAPI.
- **Sunset Notice:** respons API versi deprecated wajib menyertakan header standar `Deprecation: true` dan `Sunset: <HTTP-date>` serta jadwal penghapusan yang tercantum di `CONSUMPTION_SPEC.md`.

<!-- checklist -->
- [ ] Konsumen BI dan Data API menunjuk versi kontrak eksplisit (`v1`/`v2`) serta tercatat sebagai consumer pada metadata kontrak.
- [ ] Endpoint/view versi deprecated menandai jadwal `Deprecation`/`Sunset` secara eksplisit sebelum dinonaktifkan.

<!-- target: git -->
## Data Contract: Enforced (Git & CI)

CI bertindak sebagai hakim otomatis yang memblokir setiap perubahan breaking kontrak tanpa versioning baru dan persetujuan pemilik terkait.

### Aturan Enforced Contract di CI
- **Automated Breaking-Change Diff Gate:** CI wajib menjalankan diff kontrak otomatis pada setiap PR terhadap `main`:
  - `contracts/ingestion/` & `contracts/serving/`: cek penghapusan kolom, perubahan tipe data, atau perubahan nullability menjadi lebih ketat (mis. dengan validator JSON Schema/YAML diff).
  - `warehouse/`: cek `dbt parse` / contract enforcement check terhadap manifest produksi.
  - `api/` / `consumption/`: cek `oasdiff breaking` (atau tool OpenAPI diff setara) terhadap `openapi.yaml` di `main`.
- **Hard Fail di CI:** PR dengan perubahan breaking pada versi kontrak aktif **wajib gagal CI**; satu-satunya cara merge yang sah adalah menerbitkan versi baru (`v2`) atau memperoleh approval eksplisit `CODEOWNERS` lintas produser + konsumen sesuai prosedur deprecation.

<!-- checklist -->
- [ ] CI menjalankan automated breaking-change diff check untuk kontrak Ingestion, Warehouse, Serving, dan OpenAPI terhadap branch utama.
- [ ] Perubahan breaking pada kontrak aktif diblokir otomatis di CI hingga versi baru (`v2`) dan rencana masa transisi disediakan.
