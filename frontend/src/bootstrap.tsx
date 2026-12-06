import type { Root } from "react-dom/client"

import { Consent, ErrorScreen, Login, Logout, Screen } from "./app"
import { authorize, getRequest, signedIn, skipConsent } from "./tinyauth"

export async function startApp(root: Root) {
  const request = getRequest()
  const path = window.location.pathname

  if (path === "/login") {
    root.render(<Login />)

    return
  }

  if (path === "/error" || path === "/unauthorized") {
    root.render(<ErrorScreen />)

    return
  }

  root.render(
    <Screen title="Yopem Accounts">
      <output>Checking your session…</output>
    </Screen>,
  )

  try {
    if (path === "/oidc/authorize") {
      if (!request.oidc) {
        root.render(<ErrorScreen />)

        return
      }

      if (request.forceLogin || !(await signedIn())) {
        window.location.replace(request.loginPath)

        return
      }

      if (await skipConsent().catch(() => false)) {
        await authorize()

        return
      }

      root.render(<Consent />)

      return
    }

    if (await signedIn()) {
      root.render(<Logout />)

      return
    }

    window.location.replace(request.loginPath)
  } catch {
    root.render(<ErrorScreen />)
  }
}
