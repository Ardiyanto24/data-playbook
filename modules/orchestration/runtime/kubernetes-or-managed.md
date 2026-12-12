---
id: orchestration/runtime/kubernetes-or-managed
domain: orchestration
group: runtime
title: Kubernetes / Managed Cloud Runtime
description: Eksekusi elastis berbasis pod dinamis (KubernetesExecutor/K8s Jobs) atau Managed Orchestrator Cloud dengan Workload Identity, pod resource spec, dan auto-cleanup.
order: 72
conflicts:
  - orchestration/runtime/single-node-vps
  - orchestration/runtime/multi-worker-queue
  - orchestration/engine/lightweight-scheduler
---

<!-- target: orchestration -->
## Topologi Runtime Orchestrator: Kubernetes / Managed Cloud

Setiap eksekusi task atau pipeline berjalan pada pod ephemeral terisolasi (`KubernetesExecutor` / `KubernetesPodOperator` / `K8sRunLauncher` / Kestra K8s Runner) atau dijalankan oleh Managed Orchestrator Cloud (Cloud Composer, MWAA, Astronomer, Dagster+, Prefect Cloud).

### Aturan Definisi Workload Pod / Managed
- **Resource Requests & Limits Eksplisit:** setiap definisi task/pod wajib mendeklarasikan `cpu` & `memory` `requests` serta `limits` sesuai profil tugas (jangan wariskan default cluster tanpa batas yang berisiko memicu `OOMKilled` atau pemborosan node).
- **Node Selector / Tolerations untuk Beban Berat:** arahkan job berat/backfill ke node pool terpisah (mis. spot/preemptible khusus batch yang idempoten) sementara scheduler dan pipeline P1 tetap di node pool on-demand yang stabil.
- **Immutable Container Image & Pull Policy:** gunakan image tag SemVer atau SHA digest (`imagePullPolicy: IfNotPresent` untuk tag immutable, dilarang `:latest`) agar setiap retry/backfill menjalankan kode yang persis sama.
- **Anti-Local Storage & Fast Startup:** bangun image container ramping (multi-stage build) agar *pod cold-start* tetap cepat, dan gunakan Object Storage untuk seluruh pertukaran data antar-pod.

<!-- checklist -->
- [ ] Setiap task/pod mendefinisikan `requests` dan `limits` CPU/RAM eksplisit serta memakai image tag immutable (bukan `:latest`).
- [ ] Beban batch/backfill terpisah dari workload P1 melalui node selector/tolerations atau dedicated pool, dan seluruh pertukaran data melalui Object Storage.

<!-- target: ops -->
## Infrastruktur Runtime Orchestrator: Kubernetes / Managed Cloud

Standar keamanan identitas, pembersihan pod, kuota namespace, dan observability pada lingkungan Kubernetes atau Managed Cloud.

### Aturan Wajib Ops Kubernetes / Managed
- **Workload Identity / IRSA (Tanpa Static Key JSON):** otorisasi pod ke Cloud Storage, DWH, dan Secret Manager wajib menggunakan **Kubernetes ServiceAccount terikat IAM (IRSA / GCP Workload Identity / Managed Identity)** — dilarang me-mount file key JSON statis ke dalam pod.
- **Auto-Cleanup Pod Selesai:** konfigurasikan `ttlSecondsAfterFinished` (atau `is_delete_operator_pod=True` setelah log tersimpan di remote logging) agar ribuan pod `Completed`/`Error` tidak memenuhi etcd dan kuota IP cluster.
- **Namespace Isolation & ResourceQuota:** pisahkan namespace untuk `staging` dan `prod` dengan `ResourceQuota`, `LimitRange`, dan `NetworkPolicy` yang membatasi akses keluar-masuk ke DWH/Serving saja.
- **Remote Logging & Pod Eviction Alert:** wajib arahkan log pod ke Cloud Logging / Object Storage / Loki sebelum pod dihapus, dan pasang alert untuk status `OOMKilled`, `ImagePullBackOff`, serta `CrashLoopBackOff`.

<!-- checklist -->
- [ ] Pod menggunakan Workload Identity / IRSA least-privilege per namespace/job tanpa file service account JSON statis.
- [ ] Pembersihan otomatis pod selesai (`ttlSecondsAfterFinished` / delete pod) dan remote logging aktif agar cluster tidak menimbun pod mati.
- [ ] Namespace `staging` dan `prod` terpisah dengan `ResourceQuota`, `NetworkPolicy`, serta alert `OOMKilled`/`ImagePullBackOff`.
