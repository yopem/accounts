# Sign in with Yopem Accounts

Use Yopem Accounts as an OpenID Connect (OIDC) provider. Your app talks to
`accounts.yopem.com`, not Google. Yopem Accounts uses stock Tinyauth to sign
users in. Each app creates and checks its own session.

## Register an app

1. Ask the Yopem Accounts operator for a confidential OIDC client. Use a
   separate client for each app and environment. Give the operator the exact
   callback URL, for example `https://todo.yopem.com/auth/callback`.
2. Store the issuer, client ID, client secret, and callback URL in server
   configuration. Do not put the secret in a browser bundle or a public
   environment variable. Keep the app's session key separate.
3. Load the provider metadata from the fixed issuer URL. Cache the metadata and
   let the OIDC library refresh signing keys on rotation.

```dotenv
YOPEM_OIDC_ISSUER=https://accounts.yopem.com
YOPEM_OIDC_CLIENT_ID=replace-me
YOPEM_OIDC_CLIENT_SECRET=server-only-secret
YOPEM_OIDC_REDIRECT_URI=https://todo.yopem.com/auth/callback
```

Use these live endpoints through discovery:

| Endpoint  | URL                                                           |
| --------- | ------------------------------------------------------------- |
| Discovery | `https://accounts.yopem.com/.well-known/openid-configuration` |
| Authorize | `https://accounts.yopem.com/authorize`                        |
| Token     | `https://accounts.yopem.com/api/oidc/token`                   |
| UserInfo  | `https://accounts.yopem.com/api/oidc/userinfo`                |
| JWKS      | `https://accounts.yopem.com/.well-known/jwks.json`            |

The issuer does not advertise PKCE methods in discovery. Tinyauth v5.2.0 [checks
the verifier when a challenge is sent][pkce]. Send S256 explicitly. Do not turn
PKCE off to work around the missing metadata.

## Implement two server routes

### `GET /auth/login`

Generate random `state`, `nonce`, and a PKCE verifier. Save them as a
short-lived, single-use transaction tied to the browser's app session. Save only
a validated app-local return path. Redirect the browser to the discovered
authorization endpoint with these parameters:

- `response_type=code`
- `scope=openid profile email` (omit scopes the app does not need)
- `client_id` and the exact `redirect_uri`
- `state`, `nonce`, `code_challenge`, and `code_challenge_method=S256`

On protected browser routes, start this flow when the app has no session. For
JSON APIs, return `401` instead of redirecting API callers to a sign-in page.
Leave `prompt` unset for normal sign-in. An existing issuer session can avoid a
trip to Google, but a new client can still require consent.

### `GET /auth/callback`

1. Match and consume the browser's transaction. Reject missing, mismatched,
   expired, or reused state. Handle provider errors without logging tokens,
   authorization codes, or secrets.
2. Exchange the code on the server. Send the same redirect URI and the PKCE
   verifier. Authenticate the client with its secret using a method from
   discovery.
3. Use an OIDC library to verify the ID token's signature against the issuer
   JWKS, exact issuer, audience, expiry, and nonce. Use `sub` from the verified
   ID token. If you call UserInfo, verify that its `sub` matches the ID token.
4. Find or create the local account by `(iss, sub)`. Treat email and display
   name as profile fields, not account keys. Tinyauth can issue different
   subjects to different clients; do not use `sub` as a cross-app account ID.
5. Create the app session with a fresh ID. Use a host-only cookie with `Secure`,
   `HttpOnly`, and `SameSite=Lax`. Redirect to the saved app-local path. Keep
   tokens server-side. If you only need sign-in, do not store refresh tokens.

Register logout as a `POST` in your app and use its CSRF protection. App logout
only clears that app's session. The issuer does not advertise an OIDC
end-session endpoint; do not assume that logout clears other app sessions.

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

- Sign in through Google and verify that the app creates its own session.
- Open a protected page in a second app in the same browser. Verify that it
  redirects through Yopem Accounts without returning to Google. Check whether a
  first-time consent screen appears for that app.
- Check rejected callbacks, wrong state and nonce, a wrong PKCE verifier, and
  reuse of a code. None should create a local session.
- Sign out of one app and check that it clears its app session. Test issuer
  logout separately if your deployment exposes it.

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
