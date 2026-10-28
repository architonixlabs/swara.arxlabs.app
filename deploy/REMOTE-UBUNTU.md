# Deploying Swara to the Ubuntu Docker host

> **One-time privacy migration — done 2026-10-29 (v1.1.0):** the pre-v1.1 combined-format
> `/srv/weblogs/swara/access.log` (client IPs + readable `/t/<tune>` paths) was moved to
> `/srv/log-archive/swara/access-pre-v1.1.log.gz` — root-only (dir 700, file 600) and outside
> `/srv/weblogs`, which the GoAccess container mounts in full. New rows contain neither. See
> `docs/PRIVACY.md`.

> **Which stack is public:** `swara.arxlabs.app` is served by **`swara-dev` on :8050** through the
> host's Cloudflare Tunnel (verified 2026-10-29: identical build hash; nothing runs on :9050). The
> `prod` overlay on :9050 is not currently used. Redeploying `swara-dev` updates the public site.

Swara's music engine is a **static, offline-capable PWA** (Vite/React). The hosted stack adds an
nginx container plus a small Node service for Open-Graph cards and two aggregate counters, backed by
one counter volume. It deploys to the shared Ubuntu host at `192.168.1.8`, built remotely over an
SSH Docker context — no Docker engine runs the build locally.

## Ports (from the deploy-to-ubuntu port registry — block 5)

| Env  | Project      | Host port | URL                     |
| ---- | ------------ | --------- | ----------------------- |
| dev  | `swara-dev`  | **8050**  | http://192.168.1.8:8050 |
| prod | `swara-prod` | **9050**  | http://192.168.1.8:9050 |

`8051–8059` / `9051–9059` are reserved for future Swara services.

## One-time setup

1. **SSH key** to the host (already present here: `~/.ssh/id_ed25519`). Confirm it works:
   ```
   ssh ram@192.168.1.8 'docker ps'
   ```
   If docker needs sudo: `sudo usermod -aG docker $USER` on the server, then re-login.
2. **Config:** copy `deploy/remote.conf.example` → `deploy/remote.conf` (git-ignored). It points at
   the shared `avalokh-ubuntu` context (`ssh://ram@192.168.1.8`). The deploy script auto-creates
   that context on first run if missing.

## Daily usage

From the repo root (Windows PowerShell):

```
.\deploy.ps1 dev up        # build + (re)start dev on :8050   (default — same as .\deploy.ps1)
.\deploy.ps1 dev logs      # tail logs
.\deploy.ps1 dev ps        # status
.\deploy.ps1 dev down      # stop + remove the dev stack
.\deploy.ps1 prod up       # build + start prod on :9050 (asks you to type 'prod')
```

Bash twin (`./deploy.sh dev up`) is identical. Under the hood:

```
docker --context avalokh-ubuntu compose -p swara-dev  -f docker-compose.yml up -d --build
docker --context avalokh-ubuntu compose -p swara-prod -f docker-compose.yml -f docker-compose.prod.yml up -d --build
```

## Deploying from the Linux host (no local Docker CLI)

When the workstation has no Docker CLI, build and run on the host itself — same project names, so
the same containers and volumes are replaced:

```
git archive --format=tar.gz -o swara-<sha>.tar.gz <sha>
scp swara-<sha>.tar.gz ram@192.168.1.8:apps/swara/releases/
ssh ram@192.168.1.8 'cd ~/apps/swara/releases && mkdir <sha> && tar xzf swara-<sha>.tar.gz -C <sha> \
  && cd <sha> && docker compose -p swara-dev up -d --build'
```

**Staging first:** a throwaway `swara-stage` project on :8059 with its own image tags, logs and
counter volume (`~/apps/swara/stage.override.yml`). The host's default Docker address pools are
exhausted, so a _new_ compose project needs an explicit subnet (`networks.default.ipam`); existing
projects keep their networks. Run the e2e suite against it through
`ssh -L 18059:127.0.0.1:8059 …` (localhost is a secure context, so the service-worker and clipboard
tests run as in production). Tear it down with `docker compose -p swara-stage … down -v`.

## Updating

Just re-run `.\deploy.ps1 dev up` — it rebuilds the image from the current source and recreates the
container. nginx never-caches `index.html` / `sw.js`, so the PWA picks up the new build on reload.

## DNS / public domain

The public domain is `swara.arxlabs.app`. A Cloudflare Tunnel exposes this Docker deployment from
`192.168.1.8:9050`; `apps/web/public/CNAME` is retained as static domain metadata, not as a GitHub
Pages deployment switch. See `docs/RELEASING.md` when changing the hostname.
