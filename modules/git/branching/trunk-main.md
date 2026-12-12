---
id: git/branching/trunk-main
domain: git
group: branching
title: "Branching Strategy: Trunk-Based (Main + Short Feature Branches)"
description: Alur ramping berbasis satu branch utama (main) dengan feature branch berumur pendek, squash merge, dan CI ketat sebelum masuk main.
order: 11
conflicts:
  - git/branching/main-staging
---

## Strategi Branching: Trunk-Based (`main` + Feature Branch Pendek)

Cocok untuk solo engineer atau tim kecil yang mengutamakan kecepatan iterasi dengan disiplin CI ketat agar `main` selalu dalam keadaan *deployable*.

### Aturan Alur Branch
- **Satu Branch Utama (`main`):** `main` selalu siap rilis; aktifkan branch protection (wajib lulus seluruh status check CI sebelum merge, dilarang force push).
- **Feature Branch Berumur Pendek (`<= 1–3 hari`):** seluruh perubahan dikerjakan di branch `feat/<scope>-<slug>`, `fix/<scope>-<slug>`, atau `chore/<scope>-<slug>` yang bercabang langsung dari `main`.
- **Squash & Merge:** gunakan *squash merge* (atau rebase linear) dengan judul PR mengikuti format Conventional Commits sehingga `git log main` bersih, linear, dan mudah di-revert 1 commit per fitur.
- **Perubahan Besar Bertahap:** untuk perubahan skema besar atau pipeline baru yang belum selesai, pecah menjadi beberapa PR kecil aman (mis. tambah model baru tanpa mengganggu model lama, atau aktifkan jadwal pipeline dalam keadaan `paused`/feature flag hingga siap).

### Anti-Pattern
- Direct commit langsung ke `main` tanpa melewati CI lint/compile/integrity check.
- Membuat branch integrasi jangka panjang tambahan yang menduplikasi peran `main`.

<!-- checklist -->
- [ ] Seluruh pekerjaan dilakukan melalui branch pendek (`feat/*`, `fix/*`, `chore/*`) dari `main` dan di-merge setelah seluruh CI check hijau.
- [ ] Branch `main` terlindungi dari force push dan selalu berada dalam kondisi deployable dengan histori linear (squash/rebase).
