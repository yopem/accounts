# Sign in with Yopem Accounts

Use this guide to add **Sign in with Yopem Accounts** to a server-backed app.
Yopem Accounts is the app's OpenID Connect (OIDC) provider. It uses Tinyauth to
sign users in with Google. Your app registers with Yopem Accounts, not Google.
It creates its own session and controls access to its own resources.

If you operate the issuer, see the [deployment guide](../README.md) instead. A
browser-only app needs a backend to use the confidential client in this guide.

## Start here

1. In the client app, find the server routes, session store, login guard, logout
   handler, and local user model. Reuse them. Keep permissions in the app.
2. Select the app environment and its public callback URL. Use the framework
   notes below to find where to add the two routes.
3. Check the client app's existing `.env` and server environment for OIDC
   settings. Reuse a matching registration. Then implement the flow and run the
   staging checks before you enable sign-in in production.

## Register and configure the client

Use a **confidential OIDC client** for each app and environment. Before you ask
the Yopem Accounts operator, check the client app's `.env` and secret store. If
you have access to the issuer's configuration, also check for an existing
registration for this app and environment. Reuse it if the credentials are
available and the callback is on its allowlist. Do not ask for a new client or
for a copy of the issuer's `.env`.

If you cannot complete the setup with the configuration you can access, ask the
operator only for what is missing. Give the app name, environment, and exact
public callback URL, for example `https://todo.yopem.com/auth/callback`. The
scheme, host, port, path, and trailing slash must match. Use a separate
registration with the exact development callback for local development.

### Issuer environment: Tinyauth operator

The operator uses `oidc create` to generate a client ID and secret and adds the
registration to the issuer environment. The root
[`.env.example`](../.env.example) is the template for the issuer, not for the
client app. See the official
[Tinyauth environment reference](https://tinyauth.app/docs/reference/configuration/#tab-panel-0-0)
and
[OIDC client registration guide](https://tinyauth.app/docs/guides/oidc/#tinyauth-configuration).

| Tinyauth variable in `.env.example`               | Value                                                            |
| ------------------------------------------------- | ---------------------------------------------------------------- |
| `TINYAUTH_APPURL`                                 | Public issuer URL. Production uses `https://accounts.yopem.com`. |
| `TINYAUTH_OIDC_CLIENTS_YOPEM_CLIENTID`            | Client ID from `oidc create`.                                    |
| `TINYAUTH_OIDC_CLIENTS_YOPEM_CLIENTSECRET`        | Client secret from `oidc create`.                                |
| `TINYAUTH_OIDC_CLIENTS_YOPEM_NAME`                | App name shown on the consent screen.                            |
| `TINYAUTH_OIDC_CLIENTS_YOPEM_TRUSTEDREDIRECTURIS` | The app's allowed callback URLs.                                 |

`YOPEM` is the registration name in the template. Use a distinct registration
name for each app and environment. `TINYAUTH_OAUTH_PROVIDERS_GOOGLE_REDIRECTURL`
is the callback from Google to the issuer, not the callback from the issuer to
the client app.

### Client app environment: integration agent

Check the client app's `.env`, tracked `.env.example`, and server configuration
loader first. Keep working settings. For a new integration, use the Tinyauth
names below in the app's server configuration loader and tracked `.env.example`.
Leave the credentials empty in the tracked file.

```dotenv
TINYAUTH_APPURL=https://accounts.yopem.com
TINYAUTH_OIDC_CLIENTS_YOPEM_CLIENTID=
TINYAUTH_OIDC_CLIENTS_YOPEM_CLIENTSECRET=
TINYAUTH_OIDC_REDIRECTURI=https://todo.yopem.com/auth/callback
```

Replace `YOPEM` in the credential variable names with the app's registration
name. `TINYAUTH_OIDC_REDIRECTURI` is a client-app setting, not a Tinyauth issuer
option. Set it to one URL from the issuer's `TRUSTEDREDIRECTURIS` list. Do not
copy the full list into the app's callback setting.

1. Set the issuer to `https://accounts.yopem.com` for production. For another
   environment, use its operator-provided issuer URL.
2. Keep the configured client ID and secret if they are for this app and
   environment. If you have access to a matching issuer registration, use its
   client ID and secret to fill missing settings. Do not use another app's
   credentials, copy the full issuer `.env`, or print secret values.
3. Set one callback URL for this app environment. It must match an entry in the
   registration's Tinyauth allowlist. Keep the app's session key separate.
4. Put local values in the client app's ignored `.env`, or use its local secret
   store. Use the deployment's secret store in production. Before adding real
   credentials to `.env`, confirm from the client app root that
   `git check-ignore .env` prints `.env` and `git ls-files -- .env` prints
   nothing.
5. Check the **server's effective environment**, not only the file. Require all
   four settings to be present and nonempty. Check the issuer against discovery
   and the callback against the registered URL. Report missing variable names,
   not values. Keep the client secret out of browser bundles and logs.

## Discover the provider

Load metadata from the configured issuer, never from a request parameter.
Require the metadata's `issuer` to equal the configured issuer exactly. Cache
metadata and let the OIDC library refresh signing keys when they rotate. Use the
discovered endpoints in code; this table is for reference.

| Endpoint  | URL                                                           |
| --------- | ------------------------------------------------------------- |
| Discovery | `https://accounts.yopem.com/.well-known/openid-configuration` |
| Authorize | `https://accounts.yopem.com/authorize`                        |
| Token     | `https://accounts.yopem.com/api/oidc/token`                   |
| UserInfo  | `https://accounts.yopem.com/api/oidc/userinfo`                |
| JWKS      | `https://accounts.yopem.com/.well-known/jwks.json`            |

Check discovery before you implement the callback. This request needs no client
credentials. With `curl` and `jq`, it should print `true` and exit with status
0:

```sh
issuer=https://accounts.yopem.com
curl -fsS "$issuer/.well-known/openid-configuration" |
  jq -e --arg issuer "$issuer" '
    .issuer == $issuer and
    ([.authorization_endpoint, .token_endpoint, .jwks_uri] |
      all(type == "string" and startswith($issuer + "/")))'
```

Discovery lists `client_secret_basic` and `client_secret_post` for the token
endpoint. Use one of these methods through the OIDC library. The issuer does not
advertise PKCE methods. Tinyauth v5.2.0 [checks the verifier when a challenge is
sent][pkce]. Configure the client to send S256 explicitly rather than letting
missing metadata disable PKCE.

## Implement two server routes

### `GET /auth/login`

Allow requests without an authenticated app session. Generate independent random
values for `state`, `nonce`, and the PKCE verifier with the OIDC library or a
cryptographic random source. `state` binds the callback to the browser's login
attempt. `nonce` binds the ID token to that attempt. The PKCE verifier binds the
code exchange to the app that started the attempt.

Store these values on the server as a short-lived, single-use transaction tied
to the browser's pre-login session. Store the validated return path with the
transaction. Accept only paths on the app's own origin; use a fixed default if
the input is absent or invalid. Use the verifier to derive the S256 challenge,
then redirect the browser to the discovered authorization endpoint with these
parameters:

- `response_type=code`
- `scope=openid profile email` (omit scopes the app does not need)
- `client_id` and the exact `redirect_uri`
- `state`, `nonce`, `code_challenge`, and `code_challenge_method=S256`

Leave `prompt` unset for normal sign-in. An existing issuer session can avoid a
trip to Google, but a new client can still require consent.

### `GET /auth/callback`

Keep the callback outside the authenticated route group, but give it access to
the same session store as the login route.

1. Match `state` to the transaction in this browser's session. Reject missing,
   mismatched, expired, or reused state. Consume a matched transaction once,
   before you exchange the code. On denial or failure, show a safe error and
   offer a new sign-in attempt. Keep tokens, codes, and secrets out of logs,
   including request logs for the callback URL.
2. Exchange the code on the server. Send the same redirect URI and the stored
   PKCE verifier. Authenticate the client with its configured secret.
3. Require an ID token. Use an OIDC library to verify its signature with the
   issuer's JWKS and check the exact issuer, app client ID as audience, expiry,
   and stored nonce. If you call UserInfo for profile data, require its `sub` to
   match the verified ID token's `sub`.
4. Find the local account by the verified `(iss, sub)` pair. Create a new
   account only if the app's enrollment policy allows it. Email and display name
   are profile fields, not account keys. Tinyauth uses pairwise subjects:
   different clients can receive different `sub` values for the same user. Plan
   an explicit account mapping before you replace a client or migrate existing
   users. Do not silently link accounts by email.
5. Issue a fresh app session ID and invalidate the pre-login session ID. Use a
   host-only cookie (omit `Domain`) with `Secure`, `HttpOnly`, and
   `SameSite=Lax`. Redirect to the saved app-local path, not a callback query
   parameter. Keep provider tokens on the server. If you only need sign-in,
   discard the provider tokens after you finish the callback.

## Protect routes and sign out

Check the app session on protected server routes. If it is missing, start the
sign-in flow for browser pages and return `401` for JSON APIs. Apply the app's
authorization rules to protected pages, actions, and APIs. An ID token is not an
app session or an API credential.

Use a CSRF-protected `POST` for app logout. Invalidate the app session and clear
its cookie. App logout does not clear the issuer session or other app sessions.
The issuer has no advertised OIDC end-session endpoint. A user who signs in
again can reuse the active issuer session.

## Connect the routes to your framework

The examples below show where to wire the shared flow. They are route sketches,
not complete apps. `startYopem` and `finishYopem` stand for your handlers that
implement the steps above.

### Laravel for Rust

Use the Rust [`openidconnect`][rust-oidc] crate for discovery, the code
exchange, and ID token checks. Add both handlers in `src/routes/web.rs` so they
have Laravel session middleware. Mark the login handler as the login page if
`Authenticate` should start the OIDC flow. In the callback, use the `Auth<User>`
extractor and call `auth.login(&user).await?` after mapping the verified
identity to your app's user. Continue to use Laravel policies for permissions.
See `authentication.md` and `session.md` in the docs bundled with your installed
`laravel-rust` version.

### Laravel Go

This section uses [`laravel/go`][laravel-go], not Goravel. Add the routes in
`routes/web.go`, outside the authenticated route group. Use
[`go-oidc/v3`][go-oidc] and [`golang.org/x/oauth2`][go-oauth] for discovery,
S256 PKCE, exchange, and ID token verification. Store the pending transaction in
`r.Session()`. Verify the nonce separately after `IDTokenVerifier.Verify`. Call
`auth.Login(r, &user, false)` once the local user is known.

```go
route.Get("/auth/login", startYopem).Name("login")
route.Get("/auth/callback", finishYopem)
```

### Axum

Use [`openidconnect`][rust-oidc] and a session layer such as
[`tower-sessions`][tower-sessions]. Put the OIDC client in application state and
put the transaction in the user's session. Use `Query` for callback parameters
and `Redirect` for browser redirects. Attach the session layer to both auth
routes and the protected routes.

```rust
let routes = Router::new()
    .route("/auth/login", get(start_yopem))
    .route("/auth/callback", get(finish_yopem));
```

### Hono

Use [`openid-client` v6][js-oidc] on the server in a runtime supported by that
library. Pass the expected state, nonce, and PKCE verifier to
`authorizationCodeGrant`. Call [`enableNonRepudiationChecks`][js-oidc-jws] on
the client configuration to verify the ID token signature at code exchange. Use
the same settings for TanStack Start. Register both [Hono routes][hono] and
connect your server-side session store. If you use Hono cookie helpers, keep
only the opaque session ID in the cookie. Do not send provider tokens to a Hono
client component.

```ts
app.get("/auth/login", startYopem)
app.get("/auth/callback", finishYopem)
```

### TanStack Start

Use [`openid-client` v6][js-oidc] from a server-only module. Put the two GET
handlers in [server routes][tanstack-server-routes], for example
`src/routes/auth/login.ts` and `src/routes/auth/callback.ts`. Keep the OIDC
secret and transaction store out of route loaders that can run in the browser.
Use a server-side session check for protected loaders and actions.

```ts
export const Route = createFileRoute("/auth/callback")({
  server: { handlers: { GET: finishYopem } },
})
```

## Check before you ship

Use a registered staging client, a test account, and a fresh browser profile.
Use a second registered app in the same profile to check issuer session reuse.
Record the environment and results without cookies, tokens, codes, or secrets.

- **First sign-in:** Open a protected page when signed out. Complete Google
  sign-in and consent if shown. The app creates a new session and returns to the
  original local path.
- **Second app:** Open a protected page in the second app. It goes through Yopem
  Accounts and skips Google if the issuer session is active. The issuer can
  still ask for consent. The second app creates its own session.
- **Rejected callbacks:** Deny consent and check missing, wrong, expired, and
  reused state. In staging tests, also check a reused code, a wrong PKCE
  verifier, and an ID token with a wrong nonce. No case creates an app session.
- **Route guards:** Call a protected JSON API without a session. Expect `401`,
  not a redirect. Start login with an external return URL. Expect the app to use
  its local default.
- **Sign-out:** Sign out of one app. Its old session no longer grants access.
  The second app stays signed in.

### Troubleshoot sign-in

| Symptom                                               | Check first                                                                                                                                    |
| ----------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------- |
| Yopem Accounts rejects the redirect URI.              | Compare the app's configured public callback with the operator's allowlist. Check HTTPS and proxy headers if the app constructs URLs.          |
| The callback cannot find its transaction.             | Check that both routes use the same session middleware and store. Check that the callback host matches the host that set the pre-login cookie. |
| The token endpoint rejects client authentication.     | Check the client ID, secret, and authentication method for this environment. Use a new login attempt after a failed exchange.                  |
| The app rejects the ID token.                         | Check the configured issuer and client ID, server time, signing keys, and stored nonce. Keep verification enabled.                             |
| The app returns to login after a successful callback. | Check that the browser receives the new session cookie and that the route guard reads the same app session store.                              |

[pkce]:
  https://github.com/tinyauthapp/tinyauth/blob/v5.2.0/internal/controller/oidc_controller.go
[rust-oidc]: https://docs.rs/openidconnect/
[laravel-go]:
  https://github.com/laravel/go-framework/blob/main/docs/authentication.md
[go-oidc]: https://pkg.go.dev/github.com/coreos/go-oidc/v3/oidc
[go-oauth]: https://pkg.go.dev/golang.org/x/oauth2
[tower-sessions]: https://docs.rs/tower-sessions/
[js-oidc]: https://github.com/panva/openid-client/tree/v6.9.1
[js-oidc-jws]:
  https://github.com/panva/openid-client/blob/v6.9.1/docs/functions/enableNonRepudiationChecks.md
[hono]: https://hono.dev/docs/api/routing
[tanstack-server-routes]:
  https://tanstack.com/start/latest/docs/framework/react/guide/server-routes
