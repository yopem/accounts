# Yopem Accounts

Sign in to Yopem apps with a Google account. Yopem Accounts uses the stock
[Tinyauth](https://tinyauth.app/) binary to provide OpenID Connect (OIDC).

![Yopem Accounts sign-in screen](./preview.png)

## Features

### Google sign-in

Use one Google account to sign in to connected apps. Each app manages its own
session and access rules.

### Consent and sign-out

Review the access a connected app requests. Sign out of Yopem Accounts from its
own sign-out screen.

## Tech Stack

- **Frontend**: React, TypeScript, Yopem UI, and StyleX
- **Identity provider**: Tinyauth v5.2.0 with Google OAuth and OpenID Connect
- **Gateway**: Caddy serves the frontend and passes `/authorize`, `/api/*`, and
  `/.well-known/*` to Tinyauth on the same origin.
- **Database**: PostgreSQL
- **Build and deployment**: Vite+, pnpm, and Docker

One container runs Caddy and Tinyauth. The image does not patch or rebuild
Tinyauth. The previous OpenAuth application is on the `openauth` branch.

## Prerequisites

### For Local Development

- [Vite+](https://viteplus.dev/guide/), which uses the pnpm version in
  `package.json`

### For Docker Setup

- Docker and a PostgreSQL database
- A Google OAuth web client and an HTTPS reverse proxy

## Installation

```sh
git clone https://github.com/yopem/accounts.git
cd accounts
```

### Local Development Setup

```sh
vp install --frozen-lockfile
vp run build
```

### Docker Setup

1. Register `https://accounts.yopem.com/api/oauth/callback/google` as the Google
   OAuth callback for the Yopem deployment. If you use a different host,
   register its exact HTTPS callback instead.
2. Copy `.env.example` to `.env` if it does not already exist. Set the values
   below. Generate the client ID and secret with Tinyauth's `oidc create`
   command.

   ```sh
   image=ghcr.io/tinyauthapp/tinyauth:v5.2.0@sha256:220aa235c76393a73fece831d7ba967b8698d3907fd8e3c4c952f699c7b142a5
   docker run --rm "$image" oidc create yopem
   ```

3. Build and start the application:

   ```sh
   docker build -t yopem-accounts .
   docker volume create yopem-accounts-tinyauth-data
   docker run -d --name yopem-accounts \
     --env-file ./.env -v yopem-accounts-tinyauth-data:/data \
     -p 127.0.0.1:3000:3000 yopem-accounts
   ```

4. Route HTTPS to port `3000`. When you replace the existing Dokploy container,
   keep the database, environment variables, and `/data` volume. Do not expose
   port `3001`: Tinyauth listens there on loopback. Do not run two issuers with
   write access to the same `/data` volume.

## Environment Variables

Keep `.env` out of Git. See [`.env.example`](.env.example) for all variable
names and example values.

| Variables                                            | Purpose                                                           |
| ---------------------------------------------------- | ----------------------------------------------------------------- |
| `TINYAUTH_APPURL`                                    | Public HTTPS origin of the issuer.                                |
| `TINYAUTH_DATABASE_DRIVER`, `TINYAUTH_DATABASE_PATH` | PostgreSQL driver and connection URL.                             |
| `TINYAUTH_OAUTH_PROVIDERS_GOOGLE_*`                  | Google client ID, secret, and callback URL.                       |
| `TINYAUTH_OIDC_CLIENTS_YOPEM_*`                      | Client ID, secret, display name, and exact allowed callback URLs. |

## Usage

### Connect an app

See [Sign in with Yopem Accounts](integrations/README.md) for Laravel for Rust,
Laravel Go, Axum, Hono, and TanStack Start.

### Verify a deployment

The frontend uses Tinyauth v5.2.0 UI endpoints. Before an upgrade, check Google
sign-in, consent, sign-out, OIDC discovery, and signing keys.

## Available Commands

| Command               | Purpose                             |
| --------------------- | ----------------------------------- |
| `vp run format:check` | Check frontend formatting.          |
| `vp run lint`         | Check frontend lint rules.          |
| `vp run check`        | Check TypeScript types.             |
| `vp run build`        | Check types and build the frontend. |

Vite+ reads the shared Yopem lint and format presets from `vite.config.ts`.
Yopem UI components come from its registry. The logo and favicon come from
`yopem/ui` at `80102f153338db6094741ea9c05df017223e049f`.

## License

See [LICENSE.md](LICENSE.md). Tinyauth ships under its own license.
