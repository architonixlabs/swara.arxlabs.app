# Swara OG card service (Node + @napi-rs/canvas). Renders per-tune share images + crawler meta.
FROM node:24-alpine AS build
ENV PLAYWRIGHT_SKIP_BROWSER_DOWNLOAD=1
RUN corepack enable
WORKDIR /app

COPY pnpm-lock.yaml pnpm-workspace.yaml package.json tsconfig.base.json ./
COPY packages/core/package.json packages/core/
COPY apps/web/package.json apps/web/
COPY apps/og/package.json apps/og/
RUN pnpm install --frozen-lockfile

COPY . .
RUN pnpm build:core && pnpm --filter @swara/og build

# Collect the brand fonts (woff2) the card renderer registers at startup, plus the nine Noto
# Indic families so names typed in their own script render on cards (ADR-0005).
RUN mkdir -p /app/apps/og/fonts && \
    cp apps/web/node_modules/@fontsource/fredoka/files/fredoka-latin-700-normal.woff2 /app/apps/og/fonts/ && \
    cp apps/web/node_modules/@fontsource/nunito/files/nunito-latin-600-normal.woff2 /app/apps/og/fonts/ && \
    cp apps/web/node_modules/@fontsource/nunito/files/nunito-latin-700-normal.woff2 /app/apps/og/fonts/ && \
    cp apps/web/node_modules/@fontsource/jetbrains-mono/files/jetbrains-mono-latin-400-normal.woff2 /app/apps/og/fonts/ && \
    for script in devanagari bengali gurmukhi gujarati oriya tamil telugu kannada malayalam; do \
      cp "apps/og/node_modules/@fontsource/noto-sans-$script/files/noto-sans-$script-$script-700-normal.woff2" /app/apps/og/fonts/; \
    done

# ---- runtime ----
FROM node:24-alpine AS runtime
ENV NODE_ENV=production \
    PORT=80 \
    BASE_URL=https://swara.arxlabs.app \
    FONTS_DIR=/app/apps/og/fonts
WORKDIR /app/apps/og
# Bring the whole built workspace (node_modules incl. the musl @napi-rs/canvas binary + @swara/core).
COPY --from=build /app /app
EXPOSE 80
HEALTHCHECK --interval=30s --timeout=3s --start-period=5s \
  CMD wget -qO- http://127.0.0.1/healthz >/dev/null 2>&1 || exit 1
CMD ["node", "dist/server.js"]
