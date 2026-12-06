const parameters = new URLSearchParams(window.location.search);
const ticket = parameters.get("oidc_ticket");
const app = parameters.get("oidc_name") || "this app";
const scopes = (parameters.get("oidc_scope") || "").split(/\s+/).filter(Boolean);
const oidc = parameters.get("login_for") === "oidc" && Boolean(ticket && scopes.length);
const forceLogin = parameters.get("oidc_prompt") === "login";
const oidcQuery = new URLSearchParams();

if (oidc) {
  for (const name of ["login_for", "oidc_ticket", "oidc_name", "oidc_scope", "oidc_prompt"]) {
    const value = parameters.get(name);
    if (value) oidcQuery.set(name, value);
  }
}

export const request = {
  app,
  scopes,
  oidc,
  forceLogin,
  loginPath: oidc ? `/login?${oidcQuery}` : "/login",
};

async function api(path: string, body?: object): Promise<unknown> {
  const response = await fetch(`/api/${path}`, {
    method: body === undefined ? "GET" : "POST",
    credentials: "same-origin",
    cache: "no-store",
    redirect: "error",
    ...(body === undefined
      ? {}
      : {
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(body),
        }),
  });
  if (!response.ok) throw new Error("Tinyauth request failed");
  return response.json();
}

export async function signedIn() {
  const data = await api("context/user");
  if (typeof data !== "object" || !data || !("auth" in data))
    throw new Error("Invalid session response");
  const auth = data.auth;
  if (
    typeof auth !== "object" ||
    !auth ||
    !("authenticated" in auth) ||
    typeof auth.authenticated !== "boolean"
  ) {
    throw new Error("Invalid session response");
  }
  return auth.authenticated;
}

function redirectUrl(data: unknown, key: string) {
  if (typeof data !== "object" || !data) throw new Error("Missing redirect URL");
  const value: unknown = Object.getOwnPropertyDescriptor(data, key)?.value;
  if (typeof value !== "string") throw new Error("Missing redirect URL");
  const url = new URL(value);
  if (!["http:", "https:"].includes(url.protocol) || url.username || url.password)
    throw new Error("Invalid redirect URL");
  return url;
}

export async function googleSignIn() {
  const url = redirectUrl(await api(`oauth/url/google?${oidcQuery}`), "url");
  if (url.origin !== "https://accounts.google.com") throw new Error("Invalid Google URL");
  window.location.assign(url);
}

export async function skipConsent() {
  if (!ticket) return false;
  const data = await api(`oidc/skip-consent?${new URLSearchParams({ oidc_ticket: ticket })}`);
  return !!data && typeof data === "object" && "skipConsent" in data && data.skipConsent === true;
}

export async function authorize() {
  if (!ticket) throw new Error("Missing authorization ticket");
  const url = redirectUrl(await api("oidc/authorize-complete", { ticket }), "redirect_uri");
  window.location.replace(url);
}

export async function signOut() {
  await api("user/logout", {});
  window.location.replace(request.loginPath);
}
