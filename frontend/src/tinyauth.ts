import { z } from "zod"

const sessionResponse = z.object({
  auth: z.object({ authenticated: z.boolean() }),
})

const googleResponse = z.object({ url: z.url() })

const consentResponse = z.object({ skipConsent: z.boolean() })

const authorizeResponse = z.object({ redirect_uri: z.url() })

export function getRequest() {
  const parameters = new URLSearchParams(window.location.search)
  const ticket = parameters.get("oidc_ticket")
  const name = parameters.get("oidc_name")?.trim()
  const app = name?.length ? name : "this app"

  const scopes = (parameters.get("oidc_scope") ?? "")
    .split(/\s+/)
    .filter(Boolean)

  const oidc =
    parameters.get("login_for") === "oidc" && Boolean(ticket && scopes.length)

  const forceLogin = parameters.get("oidc_prompt") === "login"
  const oidcQuery = new URLSearchParams()

  if (oidc) {
    for (const key of [
      "login_for",
      "oidc_ticket",
      "oidc_name",
      "oidc_scope",
      "oidc_prompt",
    ]) {
      const value = parameters.get(key)

      if (value) oidcQuery.set(key, value)
    }
  }

  return {
    app,
    scopes,
    oidc,
    ticket,
    forceLogin,
    oidcQuery,
    loginPath: oidc ? `/login?${oidcQuery}` : "/login",
  }
}

interface RequestBody {
  ticket?: string
}

async function api(path: string, body?: RequestBody) {
  const options: RequestInit = {
    method: body === undefined ? "GET" : "POST",
    credentials: "same-origin",
    cache: "no-store",
    redirect: "error",
  }

  if (body !== undefined) {
    options.headers = { "Content-Type": "application/json" }
    options.body = JSON.stringify(body)
  }

  const response = await fetch(`/api/${path}`, options)

  if (!response.ok) throw new Error("Tinyauth request failed")

  return response
}

export async function signedIn() {
  const response = await api("context/user")
  const { auth } = sessionResponse.parse(await response.json())

  return auth.authenticated
}

function redirectUrl(value: string) {
  const url = new URL(value)

  if (
    !["http:", "https:"].includes(url.protocol) ||
    url.username ||
    url.password
  ) {
    throw new Error("Invalid redirect URL")
  }

  return url
}

export async function googleSignIn() {
  const { oidcQuery } = getRequest()
  const response = await api(`oauth/url/google?${oidcQuery}`)
  const url = redirectUrl(googleResponse.parse(await response.json()).url)

  if (url.origin !== "https://accounts.google.com")
    throw new Error("Invalid Google URL")

  window.location.assign(url)
}

export async function skipConsent() {
  const { ticket } = getRequest()

  if (!ticket) return false

  const response = await api(
    `oidc/skip-consent?${new URLSearchParams({ oidc_ticket: ticket })}`,
  )

  return consentResponse.parse(await response.json()).skipConsent
}

export async function authorize() {
  const { ticket } = getRequest()

  if (!ticket) throw new Error("Missing authorization ticket")

  const response = await api("oidc/authorize-complete", { ticket })

  const url = redirectUrl(
    authorizeResponse.parse(await response.json()).redirect_uri,
  )

  window.location.replace(url)
}

export async function signOut() {
  await api("user/logout", {})
  window.location.replace(getRequest().loginPath)
}
