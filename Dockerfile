FROM docker.io/library/node:24-alpine AS frontend
WORKDIR /app
COPY frontend/package.json frontend/pnpm-lock.yaml frontend/pnpm-workspace.yaml ./
RUN corepack enable && pnpm install --frozen-lockfile
COPY frontend/ ./
RUN pnpm run format:check && pnpm run lint && pnpm run build

FROM docker.io/library/caddy:2-alpine AS gateway

FROM ghcr.io/tinyauthapp/tinyauth:v5.2.0@sha256:220aa235c76393a73fece831d7ba967b8698d3907fd8e3c4c952f699c7b142a5
COPY --from=gateway /usr/bin/caddy /usr/local/bin/caddy
COPY Caddyfile /etc/caddy/Caddyfile
COPY --from=frontend /app/dist /srv
COPY --chmod=755 start-accounts.sh /usr/local/bin/start-accounts

ENV TINYAUTH_ANALYTICS_ENABLED=false \
    TINYAUTH_AUTH_SECURECOOKIE=true \
    TINYAUTH_AUTH_SUBDOMAINSENABLED=false

USER tinyauth
EXPOSE 3000
HEALTHCHECK --interval=30s --timeout=5s --start-period=5s --retries=3 CMD ["tinyauth", "healthcheck", "http://127.0.0.1:3000"]
ENTRYPOINT ["/usr/local/bin/start-accounts"]
