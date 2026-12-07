import { type ReactNode, useActionState } from "react"

import { GoogleIcon } from "@/components/icons/social"
import { Box } from "@/components/ui/box"
import { BrandLogo } from "@/components/ui/brand-logo"
import { Button, buttonVariants } from "@/components/ui/button"
import { Card, CardPanel } from "@/components/ui/card"
import { Heading } from "@/components/ui/heading"
import { HStack } from "@/components/ui/hstack"
import { Stack } from "@/components/ui/stack"
import { Text } from "@/components/ui/text"

import { LoginScreen } from "./login-screen"
import { authorize, googleSignIn, getRequest, signOut } from "./tinyauth"

export function Screen({
  title,
  children,
}: {
  title: string
  children: ReactNode
}) {
  return (
    <Box render={<main />}>
      <Stack>
        <HStack>
          <BrandLogo />
          <Text>Yopem Accounts</Text>
        </HStack>
        <Card>
          <CardPanel>
            <Stack>
              <Heading render={<h1>{title}</h1>} />
              {children}
            </Stack>
          </CardPanel>
        </Card>
      </Stack>
    </Box>
  )
}

export function Action({
  label,
  onAction,
  outline,
  children,
}: {
  label: string
  onAction: () => Promise<void>
  outline?: boolean
  children?: ReactNode
}) {
  async function run() {
    try {
      await onAction()

      return false
    } catch {
      return true
    }
  }

  const [failed, submit, pending] = useActionState(run, false)

  return (
    <form action={submit}>
      <Stack>
        <Button
          type="submit"
          size={outline ? "lg" : undefined}
          variant={outline ? "outline" : "default"}
          disabled={pending}
        >
          {children}
          {label}
        </Button>
        {failed && (
          <Text role="alert">Could not complete the request. Try again.</Text>
        )}
      </Stack>
    </form>
  )
}

export function Login() {
  return (
    <LoginScreen>
      <Text>Use your Google account to sign in.</Text>
      <Action label="Continue with Google" onAction={googleSignIn} outline>
        <GoogleIcon />
      </Action>
    </LoginScreen>
  )
}

export function Consent() {
  const request = getRequest()
  const cancel = request.loginPath.replace(/^\/login/, "/logout")

  return (
    <Screen title={`Continue to ${request.app}?`}>
      <Text>This app requests access to:</Text>
      <Box render={<ul />}>
        {[...new Set(request.scopes)].map((scope) => (
          <Box render={<li />} key={scope}>
            {scope}
          </Box>
        ))}
      </Box>
      <Action label="Continue" onAction={authorize} />
      <a className={buttonVariants({ variant: "outline" })} href={cancel}>
        Cancel
      </a>
    </Screen>
  )
}

export function Logout() {
  return (
    <Screen title="Sign out">
      <Text>Sign out of Yopem Accounts.</Text>
      <Action label="Sign out" onAction={signOut} />
    </Screen>
  )
}

export function ErrorScreen() {
  return (
    <Screen title="Could not sign in">
      <Text>
        Go back to your app and start again, or open the sign-in page.
      </Text>
      <a className={buttonVariants({ variant: "outline" })} href="/login">
        Go to sign in
      </a>
    </Screen>
  )
}
