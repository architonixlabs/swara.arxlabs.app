# Swara — static PWA (Vite/React). Multi-stage: build with pnpm, serve with nginx.
# Built on the remote Docker host via `docker --context avalokh-ubuntu compose build`.

# ---- build ----
FROM node:24-alpine AS build
ENV PLAYWRIGHT_SKIP_BROWSER_DOWNLOAD=1
RUN corepack enable
WORKDIR /app

# Install deps first (better layer cache). Copy the lockfile + every workspace manifest.
COPY pnpm-lock.yaml pnpm-workspace.yaml package.json tsconfig.base.json ./
COPY packages/core/package.json packages/core/
COPY apps/web/package.json apps/web/
RUN pnpm install --frozen-lockfile

# Build core (emits dist consumed by the web app), then the web bundle.
COPY . .
RUN pnpm build:core && pnpm --filter @swara/web build

# ---- serve ----
FROM nginx:alpine AS runtime
COPY deploy/nginx.conf /etc/nginx/conf.d/default.conf
COPY --from=build /app/apps/web/dist /usr/share/nginx/html
EXPOSE 80
# Use 127.0.0.1 (IPv4) — `localhost` resolves to ::1 first, which nginx may not serve.
HEALTHCHECK --interval=30s --timeout=3s --start-period=5s \
  CMD wget -qO- http://127.0.0.1/ >/dev/null 2>&1 || exit 1
