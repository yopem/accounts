# Yopem Accounts

Yopem Accounts runs [Tinyauth](https://tinyauth.app/) as an OpenID Connect (OIDC)
provider. Google signs users in. PostgreSQL stores Tinyauth sessions and
OIDC data. The previous OpenAuth application is on the `openauth` branch.

## Setup

You need Docker, a PostgreSQL database for Tinyauth, a Google OAuth web client,
and an HTTPS reverse proxy for `accounts.yopem.com`.

1. Build the image and make an environment file. Do not reuse the OpenAuth
   database or environment file.

   ```sh
   docker build -t yopem-auth .
   install -m 600 .env.example .env.tinyauth
   ```

2. In `.env.tinyauth`, set the PostgreSQL connection URL and the Google client
   ID and secret. Use a database and login for Tinyauth. If the database uses
   a private certificate authority, mount its CA certificate in the container
   and set `sslrootcert` in the connection URL. Tinyauth applies its database
   migrations at startup.
3. In Google Cloud, register `https://accounts.yopem.com/api/oauth/callback/google`
   as an authorized redirect URI. If you use a different issuer hostname,
   change both `TINYAUTH_APPURL` and the Google callback URL.
4. Generate the Yopem OIDC client credentials:

   ```sh
   docker run --rm yopem-auth oidc create yopem
   ```

   Set the generated ID and secret in `.env.tinyauth`. Set
   `TINYAUTH_OIDC_CLIENTS_YOPEM_TRUSTEDREDIRECTURIS` to the exact HTTPS callback
   URL used by the backend that owns this client. Separate multiple URLs with
   commas. Do not register these URLs with Google.

## Run

```sh
docker volume create yopem-auth-data
docker run -d --name yopem-auth --restart unless-stopped \
  --env-file .env.tinyauth \
  --mount type=volume,source=yopem-auth-data,target=/data \
  -p 127.0.0.1:3999:3000 \
  yopem-auth
```

On the same host, set the HTTPS reverse proxy to forward `accounts.yopem.com`
to `http://127.0.0.1:3999`. If the proxy runs in a container, use a shared
network and forward to `yopem-auth:3000` instead of publishing a port. Make
sure Tinyauth can reach PostgreSQL from its container network.

Tinyauth creates OIDC signing keys in `/data` at startup. Keep the volume
when you replace the container. Back up the volume and the database.

## Connect an application

Use `https://accounts.yopem.com/.well-known/openid-configuration` for discovery.
Use authorization code flow with PKCE and keep the OIDC client secret on the
server. An application that expects OpenAuth tokens must change to OIDC before
you switch the issuer in production.

## Login theme

The Dockerfile builds the embedded frontend from pinned Tinyauth v5.2.0
source. [`branding/login.patch`](branding/login.patch) applies the Yopem UI
palette and removes manual language selection. Review and reapply this
patch when you update Tinyauth.

## License

[AGPL-3.0-or-later](LICENSE.md). The image uses the upstream
[Tinyauth sources](https://github.com/tinyauthapp/tinyauth/tree/v5.2.0).
