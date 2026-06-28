# Deploying Swara to the Ubuntu Docker host

Swara is a fully **static PWA** (Vite/React, no backend, no database, no volumes). It deploys as a
single **nginx** container to the shared Ubuntu host at `192.168.1.8`, built remotely over an SSH
Docker context — no Docker engine runs the build locally.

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

## Updating

Just re-run `.\deploy.ps1 dev up` — it rebuilds the image from the current source and recreates the
container. nginx never-caches `index.html` / `sw.js`, so the PWA picks up the new build on reload.

## DNS / public domain

The public domain is `swara.arxlabs.app` (GitHub Pages, see `apps/web/public/CNAME` +
`docs/RELEASING.md`). This Docker deploy is the **self-hosted** copy on the LAN; if you want it
public, point a reverse proxy / tunnel at `192.168.1.8:9050`.
