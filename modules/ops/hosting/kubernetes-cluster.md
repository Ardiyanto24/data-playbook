---
id: ops/hosting/kubernetes-cluster
domain: ops
group: hosting
title: "Infra Hosting: Kubernetes Cluster"
description: Operasional platform data di Kubernetes dengan Helm/Kustomize GitOps, isolasi namespace, ResourceQuota, NetworkPolicy, Workload Identity, dan node pool terpisah.
order: 12
conflicts:
  - ops/hosting/vps-docker-compose
  - ops/hosting/cloud-managed-hybrid
---

## Topologi Infrastruktur: Kubernetes Cluster

Komponen orchestrator, container jobs (`KubernetesPodOperator`/Jobs/CronJobs), Data API, dan layanan pendukung dijalankan di atas cluster Kubernetes dengan manifest deklaratif di `ops/k8s/` atau Helm chart.

### Aturan Wajib Operasional Kubernetes Data Platform
- **Deklaratif & GitOps-Ready:** seluruh manifest (`Deployment`, `Job`, `CronJob`, `Service`, `Ingress`, `NetworkPolicy`, `ConfigMap`) disimpan di `ops/k8s/` (Kustomize overlay `staging`/`prod` atau Helm chart dengan `values-prod.yaml`) dan dilarang menerapkan `kubectl edit` ad-hoc di produksi.
- **Isolasi Namespace & Guardrails:**
  - Pisahkan namespace `data-staging` dan `data-prod`.
  - Terapkan `ResourceQuota` dan `LimitRange` di setiap namespace serta `requests` + `limits` CPU/memori eksplisit pada **setiap** pod/container.
- **Node Pool Separation:** pisahkan node pool untuk control plane/API stabil (`on-demand`) vs node pool elastis untuk batch extractor/transformasi berat (`autoscaling` / spot dengan toleration khusus untuk job idempoten).
- **Security Context & NetworkPolicy:**
  - Wajib `runAsNonRoot: true`, `allowPrivilegeEscalation: false`, `readOnlyRootFilesystem: true` (mount `emptyDir` berbatas `sizeLimit` bila butuh `/tmp`).
  - Terapkan `NetworkPolicy` default-deny ingress/egress dan hanya buka trafik ke DWH, Serving DB, Object Storage, dan API sumber yang diizinkan.
- **Pod Hygiene & Probes:** seluruh service jangka panjang (Data API, webserver, scheduler) wajib memiliki `livenessProbe`, `readinessProbe`, dan `PodDisruptionBudget`; seluruh batch `Job` wajib memiliki `ttlSecondsAfterFinished` dan `activeDeadlineSeconds`.

<!-- checklist -->
- [ ] Seluruh manifest K8s dikelola deklaratif (Helm/Kustomize) dengan pemisahan namespace `data-staging` dan `data-prod` serta `ResourceQuota`/`LimitRange`.
- [ ] Setiap pod menetapkan `requests`/`limits`, `runAsNonRoot: true`, `allowPrivilegeEscalation: false`, dan `NetworkPolicy` terkunci.
- [ ] Batch `Job` memasang `ttlSecondsAfterFinished` dan `activeDeadlineSeconds`, sedangkan service jangka panjang memiliki readiness/liveness probes dan `PodDisruptionBudget`.
