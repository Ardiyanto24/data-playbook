import type { Catalog } from "./catalog.js";
import {
  DOMAIN_META,
  formatRequirementLabel,
  getGroupMeta,
  sortGroupNames,
} from "./groups.js";
import type { ParsedModule } from "./parser.js";
import {
  DOMAINS,
  SPEC_DOMAINS,
  getGuideFilename,
  getSpecFilename,
  type ModuleDomain,
} from "./schema.js";

function formatOptionLine(mod: ParsedModule): string {
  const tags: string[] = [];
  if (mod.frontmatter.requires.length > 0) {
    tags.push(`Syarat: ${mod.frontmatter.requires.map(formatRequirementLabel).join(", ")}`);
  }
  if (mod.frontmatter.auto_include.length > 0) {
    tags.push(`Otomatis tambah: ${mod.frontmatter.auto_include.map((id) => `\`${id}\``).join(", ")}`);
  }
  const suffix = tags.length > 0 ? ` *(${tags.join(" | ")})*` : "";
  return `  - \`${mod.frontmatter.id}\` (**${mod.frontmatter.title}**): ${mod.frontmatter.description}${suffix}`;
}

function renderCatalogGroupsForDomain(catalog: Catalog, domain: ModuleDomain): string[] {
  const groups = sortGroupNames(
    domain,
    catalog.getGroupsForDomain(domain).filter((g) => g !== "_core"),
  );
  const lines: string[] = [];

  for (const group of groups) {
    const meta = getGroupMeta(domain, group);
    const mods = catalog
      .getModulesByDomain(domain)
      .filter((m) => m.frontmatter.group === group);
    if (mods.length === 0) continue;

    const modeLabel = meta.multiple ? "Pilih 0 atau lebih" : "Pilih 1";
    lines.push(`- [ ] **${meta.title}** *(${modeLabel})*: ${meta.description}`);
    for (const mod of mods) {
      lines.push(formatOptionLine(mod));
    }
  }

  return lines;
}

export function generateSpecChecklist(catalog: Catalog): string {
  const nonCoreCount = catalog.modules.filter((m) => m.frontmatter.group !== "_core").length;

  const lines: string[] = [
    `<!-- data-playbook-spec-checklist | catalog v${catalog.version} -->`,
    `<!-- Dihasilkan otomatis dari katalog data-playbook (${catalog.modules.length} modul, ${nonCoreCount} opsi pilihan, ${catalog.presets.length} preset). -->`,
    "",
    "# Checklist Diskusi Spesifikasi Proyek Data Engineering (`data-playbook`)",
    "",
    "Dokumen ini adalah **panduan wawancara dan ceklist diskusi awal (Tahap 1)** untuk AI coding agent dan pemilik proyek sebelum mengompilasi panduan teknis (`*_GUIDE.md`) dari `data-playbook`.",
    "",
    "---",
    "",
    "## Batas Tegas: Dokumen SPEC vs Dokumen `*_GUIDE.md` (WAJIB DIPATUHI AI)",
    "",
    "| Tulis di `docs/spec/*.md` (**SPEC = APA & KENAPA**) | JANGAN Tulis di SPEC (Sudah Ada di `docs/guide/*_GUIDE.md`) |",
    "|---|---|",
    "| Tujuan bisnis, ruang lingkup MVP, rumus pasti KPI (`net_revenue`, dll.) | Aturan coding generik (anti `SELECT *`, anti `FLOAT`, CTE hygiene) |",
    "| Daftar keputusan arsitektur & stack terpilih + **alasan bisnis/teknisnya** | Penjabaran ulang standar idempotency, retry, anti-OOM, atau Docker hygiene |",
    "| Inventaris sumber konkret, daftar endpoint & jadwal spesifik tiap grup | Aturan cara menulis atomic swap, token lock, atau `catchup=False` |",
    "| Daftar tabel Bronze/Silver/Gold/Serving, *grain*, definisi kolom, & field PII nyata | Checklist pengujian, Conventional Commits, atau aturan CI/CD umum |",
    "| Daftar dashboard BI, endpoint Data API (OpenAPI), role/tenant, & SLA jam tayang | Standar isolasi jaringan, secret management, & backup generik |",
    "",
    "## Instruksi untuk AI Coding Agent",
    "",
    "1. **Diskusi bertahap, bukan membanjiri pertanyaan:** bahas satu domain atau satu kelompok keputusan per giliran. Tawarkan opsi konkret beserta trade-off singkatnya.",
    "2. **Tandai status setiap keputusan** di dokumen SPEC:",
    "   - **`[Putusan]`**: sudah disepakati dan dikunci.",
    "   - **`[Usulan]`**: arah default sementara yang masih bisa diubah.",
    "   - **`[Terbuka]`**: butuh data tambahan atau keputusan lanjutan sebelum eksekusi.",
    "3. **Pola pasangan output Tahap 1 (`docs/spec/`):**",
    "   - Induk lintas-domain: `docs/spec/PROJECT_SPEC.md`",
    ...SPEC_DOMAINS.map(
      (d) => `   - \`${d}\`: \`docs/spec/${getSpecFilename(d)}\` <-> \`docs/guide/${getGuideFilename(d)}\``,
    ),
    "   - **`git` dan `ops` TIDAK memiliki file `GIT_SPEC.md` atau `OPS_SPEC.md`:** cukup pilih opsinya pada Bagian 8 & 9 lalu centang di `PLAYBOOK_FORM.md`.",
    "4. **Hormati kompatibilitas antar-opsi:** perhatikan keterangan *(Syarat: ...)* dan *(Otomatis tambah: ...)* agar kombinasi stack valid.",
    "5. **Jembatan ke Tahap 2 (Kompilasi Aturan `data-playbook`):** setelah seluruh keputusan kritis berstatus `[Putusan]`, petakan ID modul terpilih ke `PLAYBOOK_FORM.md`, pratinjau dengan `--dry-run`, lalu kompilasi `docs/guide/*_GUIDE.md`.",
    "",
    "---",
    "",
    "## 0. Konteks Proyek, Ruang Lingkup & Preset Awal (`docs/spec/PROJECT_SPEC.md`)",
    "",
    "### A. Spesifikasi Bisnis & Ruang Lingkup Proyek",
    "- [ ] **Tujuan & Masalah Data:** keputusan bisnis atau fitur aplikasi apa yang didukung pipeline ini, dan siapa stakeholder utamanya?",
    "- [ ] **Ruang Lingkup MVP vs Fase Lanjut:** sumber, mart, dan dashboard/API mana yang wajib masuk rilis pertama, dan mana yang eksplisit ditunda?",
    "- [ ] **Daftar KPI & Rumus Bisnis Eksplisit:** tuliskan definisi matematis metrik kunci (perlakuan refund, cancel, diskon, pajak, mata uang, zona waktu bisnis).",
    "- [ ] **Garis Merah Bisnis (Red Lines):** batas toleransi selisih rekonsiliasi keuangan, isolasi multi-tenant, dan kepatuhan privasi/UU PDP.",
    "- [ ] **Domain Panduan Aktif:** tentukan domain yang dipakai proyek ini (mendukung proyek parsial 1-8 domain):",
    ...DOMAINS.map((d) => {
      const meta = DOMAIN_META[d];
      const specNote = meta.specFile ? `pasangan \`docs/spec/${meta.specFile}\`` : "tanpa file SPEC";
      return `  - \`${d}\` (**${meta.label}** -> \`${meta.guideFile}\`, ${specNote}): ${meta.description}`;
    }),
    "",
    "### B. Cek Cepat Preset Siap Pakai (Opsional)",
    "Jika profil proyek cocok dengan salah satu preset berikut, gunakan sebagai titik awal diskusi lalu sesuaikan seperlunya:",
    "",
    "| Preset ID | Domain Aktif | Ringkasan Stack |",
    "|---|---|---|",
    ...catalog.presets.map(
      (p) => `| \`${p.config.id}\` | ${p.config.domains.join(", ")} | ${p.config.description} |`,
    ),
    "",
    "---",
    "",
    "## 1. Domain `INGESTION` (`docs/spec/INGESTION_SPEC.md`)",
    "",
    "*Lewati bagian ini jika domain `ingestion` tidak aktif.*",
    "",
    "### A. Spesifikasi Proyek Konkret (Tulis ke `INGESTION_SPEC.md`)",
    "- [ ] **Inventaris Sumber & Kelompok Endpoint:** daftar setiap sumber (DB/API/File/Stream/SaaS), kelompok endpoint/tabelnya, jadwal tarik per kelompok (cadence), kolom watermark/window, dan estimasi volume harian.",
    "- [ ] **Karakteristik Auth, Rate-Limit & Quirks Sumber:** metode autentikasi (OAuth/API key/read-replica), masa berlaku token, batas rate-limit, kebutuhan parent-child detail fetch, serta anomali data sumber.",
    "- [ ] **Pemetaan Target Pendaratan:** tabel/schema `raw` atau lokasi bucket/prefix landing untuk masing-masing sumber serta perlakuan data rusak per sumber.",
    "- [ ] **Batasan Operasional Sumber:** jam maintenance sumber, ketersediaan read-replica, dan jeda finalisasi data (mis. settlement H+N hari).",
    "",
    "### B. Keputusan Arsitektur & Stack `data-playbook` (Catat Pilihan + Alasan di SPEC)",
    ...renderCatalogGroupsForDomain(catalog, "ingestion"),
    "",
    "---",
    "",
    "## 2. Domain `WAREHOUSE & TRANSFORM` (`docs/spec/WAREHOUSE_SPEC.md`)",
    "",
    "*Lewati bagian ini jika domain `warehouse` tidak aktif.*",
    "",
    "### A. Spesifikasi Proyek Konkret (Tulis ke `WAREHOUSE_SPEC.md`)",
    "- [ ] **Inventaris Model & Tabel per Layer:** daftar tabel per layer (Bronze/Silver/Gold atau Staging/Int/Mart), *grain* tiap tabel (1 baris = apa), primary/surrogate key, dan kolom partisi/cluster.",
    "- [ ] **Logika Bisnis & Rumus Transformasi:** aturan filter status transaksi, refund/void, mata uang, konversi zona waktu bisnis, serta dimensi apa saja yang butuh riwayat SCD Type 2.",
    "- [ ] **Seed & Referensi Bisnis:** daftar tabel lookup/mapping kategori, status, channel, atau kalender fiskal.",
    "- [ ] **Aturan Multi-Tenant & Edge Case (jika relevan):** kolom `tenant_id`, penanganan late-arriving data, dan deduplikasi sumber.",
    "",
    "### B. Keputusan Arsitektur & Stack `data-playbook` (Catat Pilihan + Alasan di SPEC)",
    ...renderCatalogGroupsForDomain(catalog, "warehouse"),
    "",
    "---",
    "",
    "## 3. Domain `SERVING LAYER` (`docs/spec/SERVING_SPEC.md`)",
    "",
    "*Lewati bagian ini jika domain `serving` tidak aktif.*",
    "",
    "### A. Spesifikasi Proyek Konkret (Tulis ke `SERVING_SPEC.md`)",
    "- [ ] **Inventaris Tabel Serving & Consistency Group:** daftar tabel/view yang di-push dari DWH ke Serving Store, pengelompokan tabel yang harus sinkron bersama, strategi sync per tabel, serta jadwal push tiap grup.",
    "- [ ] **Pola Query Konsumen & Kebutuhan Index:** filter, sort, dan agregasi yang paling sering dijalankan App/BI serta target latency query.",
    "- [ ] **Retensi Hot-Window per Tabel:** tabel mana yang menyimpan histori penuh dan tabel mana yang dibatasi rolling window (mis. 90 hari / 12 bulan).",
    "- [ ] **Metrik Rekonsiliasi DWH <-> Serving:** kolom agregat kunci (mis. jumlah baris & sum nominal) beserta toleransi selisihnya per tabel.",
    "",
    "### B. Keputusan Arsitektur & Stack `data-playbook` (Catat Pilihan + Alasan di SPEC)",
    ...renderCatalogGroupsForDomain(catalog, "serving"),
    "",
    "---",
    "",
    "## 4. Domain `CONSUMPTION (APP & BI)` (`docs/spec/CONSUMPTION_SPEC.md`)",
    "",
    "*Lewati bagian ini jika domain `consumption` tidak aktif.*",
    "",
    "### A. Spesifikasi Proyek Konkret (Tulis ke `CONSUMPTION_SPEC.md`)",
    "- [ ] **Inventaris Konsumen & Role Akses:** daftar BI Tools, aplikasi web/mobile, atau tim analyst yang membaca Serving beserta batas schema/view/endpoint dan quota/timeout masing-masing.",
    "- [ ] **Daftar Dashboard BI & Jadwal Refresh:** nama dashboard, audiens bisnis, metrik utama, mode query (DirectQuery vs Extract), dan penyelarasan jam refresh dengan push Serving.",
    "- [ ] **Daftar Endpoint Data API / View Kontrak:** path/nama view, parameter filter, jenis pagination, SLA latency, dan kebutuhan isolasi `tenant_id`.",
    "",
    "### B. Keputusan Arsitektur & Stack `data-playbook` (Catat Pilihan + Alasan di SPEC)",
    ...renderCatalogGroupsForDomain(catalog, "consumption"),
    "",
    "---",
    "",
    "## 5. Domain `ORCHESTRATION` (`docs/spec/ORCHESTRATION_SPEC.md`)",
    "",
    "*Lewati bagian ini jika domain `orchestration` tidak aktif.*",
    "",
    "### A. Spesifikasi Proyek Konkret (Tulis ke `ORCHESTRATION_SPEC.md`)",
    "- [ ] **Inventaris DAG / Asset Group & Jadwal:** daftar pipeline konkret, jadwal cron/event trigger, upstream dependency, dan alokasi concurrency pool per sumber.",
    "- [ ] **Skenario Backfill Proyek:** rentang tanggal backfill yang paling sering dibutuhkan, batas paralelisme aman, dan estimasi dampaknya ke sumber/DWH.",
    "- [ ] *(Catatan: matriks SLA, ambang anomali, dan kanal alerting didefinisikan satu pintu di `OBSERVABILITY_SPEC.md`.)*",
    "",
    "### B. Keputusan Arsitektur & Stack `data-playbook` (Catat Pilihan + Alasan di SPEC)",
    ...renderCatalogGroupsForDomain(catalog, "orchestration"),
    "",
    "---",
    "",
    "## 6. Domain `OBSERVABILITY & MONITORING` (`docs/spec/OBSERVABILITY_SPEC.md`)",
    "",
    "*Lewati bagian ini jika domain `observability` tidak aktif.*",
    "",
    "### A. Spesifikasi Proyek Konkret (Tulis ke `OBSERVABILITY_SPEC.md`)",
    "- [ ] **Matriks Tier Kekritisan & Target SLA:** pipeline/mart/endpoint mana yang masuk Tier-1 Critical vs Tier-2 Warning beserta target jam tayang atau latency maksimumnya.",
    "- [ ] **Ambang Batas Anomali (Thresholds):** batas penurunan volume baris per tabel, batas null rate, toleransi selisih rekonsiliasi, lag CDC/WAL, p95 latency Serving, dan batas biaya/disk.",
    "- [ ] **Lokasi & Retensi Tabel Audit Ledger:** tempat penyimpanan dan masa retensi `pipeline_runs`, `dq_results`, serta `serving_sync_status` (jika aktif).",
    "- [ ] **Inventaris Kanal Alerting, Eskalasi & Runbook:** kanal Critical vs Warning, PIC tiap domain, serta langkah tindak lanjut singkat untuk insiden paling umum.",
    "",
    "### B. Keputusan Arsitektur & Stack `data-playbook` (Catat Pilihan + Alasan di SPEC)",
    ...renderCatalogGroupsForDomain(catalog, "observability"),
    "",
    "---",
    "",
    "## 7. Keputusan Lintas-Domain (`BRIDGES` -> Catat di `docs/spec/PROJECT_SPEC.md`)",
    "",
    "*Aktifkan saat proyek memakai minimal 2 domain data inti. Setiap pilihan otomatis menyinkronkan aturan di seluruh guide terdampak. (Catatan: `bridges/quality` fokus pada runtime data quality di produksi; pre-deploy testing diatur per domain masing-masing.)*",
    "",
    "### A. Detail Spesifikasi Lintas-Domain (Tulis ke `PROJECT_SPEC.md`)",
    "- [ ] **Daftar Field PII Nyata:** tabel/sumber dan kolom sensitif apa saja yang ada di proyek ini, serta perlakuan spesifiknya (drop / salted hash / mask).",
    "- [ ] **Batas Kontrak & Data Owner:** siapa pemilik tiap domain/mart dan mekanisme koordinasi perubahan skema dengan tim konsumen.",
    "",
    "### B. Opsi Bridges `data-playbook`",
    ...renderCatalogGroupsForDomain(catalog, "bridge"),
    "",
    "---",
    "",
    "## 8. Pilihan Konfigurasi `GIT & CI/CD` *(Tanpa File `GIT_SPEC.md`)*",
    "",
    "*Domain `git` murni berisi aturan kerja (`GIT_GUIDE.md`). Cukup pilih konfigurasi di bawah untuk dipetakan ke `PLAYBOOK_FORM.md`.*",
    "",
    ...renderCatalogGroupsForDomain(catalog, "git"),
    "",
    "---",
    "",
    "## 9. Pilihan Konfigurasi `INFRA & OPS` *(Tanpa File `OPS_SPEC.md`)*",
    "",
    "*Domain `ops` murni berisi aturan operasional (`OPS_GUIDE.md`). Cukup pilih konfigurasi di bawah untuk dipetakan ke `PLAYBOOK_FORM.md`.*",
    "",
    ...renderCatalogGroupsForDomain(catalog, "ops"),
    "",
    "---",
    "",
    "## 10. Jembatan ke Tahap 2 (Kompilasi Aturan `data-playbook`)",
    "",
    "Setelah seluruh keputusan kritis di `docs/spec/*.md` berstatus **`[Putusan]`**:",
    "",
    "1. Centang `- [x]` seluruh domain aktif dan ID modul terpilih pada `PLAYBOOK_FORM.md` (atau pilih secara visual melalui Web Form `data-playbook`).",
    "2. Verifikasi kompatibilitas dan pratinjau file tanpa menulis perubahan apa pun:",
    "   ```bash",
    "   pnpm dlx github:Ardiyanto24/data-playbook init --config PLAYBOOK_FORM.md --dry-run",
    "   ```",
    "3. Jika hasil pratinjau valid, kompilasi seluruh panduan teknis proyek (`docs/guide/*_GUIDE.md`, `.guides.json`, dan `AGENTS.md` berpasangan):",
    "   ```bash",
    "   pnpm dlx github:Ardiyanto24/data-playbook init --config PLAYBOOK_FORM.md",
    "   ```",
    "4. Pastikan AI coding agent membaca pasangan `docs/spec/*_SPEC.md` + `docs/guide/*_GUIDE.md` melalui tabel routing di `AGENTS.md` sebelum menulis kode.",
    "",
  ];

  return lines.join("\n");
}
