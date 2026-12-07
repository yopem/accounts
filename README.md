# Yopem Accounts

Yopem Accounts serves a Yopem UI frontend and uses the stock
[Tinyauth](https://tinyauth.app/) binary for Google sign-in, sessions, and
OpenID Connect (OIDC). One container runs Caddy and one Tinyauth process.
The image does not patch or rebuild Tinyauth.
The previous OpenAuth application is on the `openauth` branch.

## Setup

Use Docker, a PostgreSQL database, a Google OAuth web client, and an HTTPS
reverse proxy for `accounts.yopem.com`. Register this Google callback:

```text
https://accounts.yopem.com/api/oauth/callback/google
```

1. Copy `.env.example` to a private environment file. Set the PostgreSQL
   connection URL, Google credentials, and the exact callback for each OIDC
   client. Generate a client ID and secret with Tinyauth's `oidc create` command.
2. Build and start the application:

   ```sh
   image=ghcr.io/tinyauthapp/tinyauth:v5.2.0@sha256:220aa235c76393a73fece831d7ba967b8698d3907fd8e3c4c952f699c7b142a5
   docker run --rm "$image" oidc create yopem
   docker build -t yopem-accounts .
   docker volume create yopem-accounts-tinyauth-data
   docker run -d --name yopem-accounts \
     --env-file ./tinyauth.env -v yopem-accounts-tinyauth-data:/data \
     -p 127.0.0.1:3000:3000 yopem-accounts
   ```

3. Route HTTPS to port `3000` of the existing Dokploy application. Keep the
   database, environment variables, and `/data` volume when replacing the
   container. Do not expose port `3001`: Tinyauth listens there on loopback.
   Do not run two issuers with write access to the same `/data` volume.

The gateway serves the sign-in, consent, sign-out, and error screens. It passes
`/authorize`, `/api/*`, and `/.well-known/*` to Tinyauth on the same origin.
The frontend uses Tinyauth v5.2.0 UI endpoints. Before an upgrade, check Google
sign-in, consent, sign-out, and OIDC discovery and signing keys.

## Connect an app

See [Sign in with Yopem Accounts](integrations/README.md) for Laravel for Rust,
Laravel Go, Axum, Hono, and TanStack Start.

## Frontend

Install [Vite+](https://viteplus.dev/guide/). `vp install` uses the pnpm
version in `frontend/package.json`.

```sh
cd frontend
vp install --frozen-lockfile
vp run format:check
vp run lint
vp run check
vp run build
```

Vite+ reads the shared Yopem lint and format presets from `vite.config.ts`.
The lint and format commands check the full frontend directory.

Yopem UI components are installed from its registry. The brand logo and favicon
are from `yopem/ui` at `80102f153338db6094741ea9c05df017223e049f`.

## License

See [LICENSE.md](LICENSE.md). Tinyauth ships under its own license.
