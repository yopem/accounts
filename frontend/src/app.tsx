import { type ReactNode, useState } from "react";
import type { Root } from "react-dom/client";
import { GoogleIcon } from "@/components/icons/social";
import { Box } from "@/components/ui/box";
import { BrandLogo } from "@/components/ui/brand-logo";
import { Button, buttonVariants } from "@/components/ui/button";
import { Card, CardPanel } from "@/components/ui/card";
import { HStack } from "@/components/ui/hstack";
import { Heading } from "@/components/ui/heading";
import { Stack } from "@/components/ui/stack";
import { Text } from "@/components/ui/text";
import { LoginScreen } from "./login-screen";
import { authorize, googleSignIn, request, signedIn, signOut, skipConsent } from "./tinyauth";

function Screen({ title, children }: { title: string; children: ReactNode }) {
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
  );
}

function Action({
  label,
  onAction,
  outline,
  children,
}: {
  label: string;
  onAction: () => Promise<void>;
  outline?: boolean;
  children?: ReactNode;
}) {
  const [pending, setPending] = useState(false);
  const [failed, setFailed] = useState(false);

  async function run() {
    setPending(true);
    setFailed(false);
    try {
      await onAction();
    } catch {
      setFailed(true);
      setPending(false);
    }
  }

  return (
    <>
      <Button
        type="button"
        size={outline ? "lg" : undefined}
        variant={outline ? "outline" : "default"}
        disabled={pending}
        onClick={run}
      >
        {children}
        {label}
      </Button>
      {failed && <Text role="alert">Could not complete the request. Try again.</Text>}
    </>
  );
}

function Login() {
  return (
    <LoginScreen>
      <Text>Use your Google account to sign in.</Text>
      <Action label="Continue with Google" onAction={googleSignIn} outline>
        <GoogleIcon />
      </Action>
    </LoginScreen>
  );
}

function Consent() {
  const cancel = request.loginPath.replace(/^\/login/, "/logout");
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
  );
}

function Logout() {
  return (
    <Screen title="Sign out">
      <Text>Sign out of Yopem Accounts.</Text>
      <Action label="Sign out" onAction={signOut} />
    </Screen>
  );
}

function ErrorScreen() {
  return (
    <Screen title="Could not sign in">
      <Text>Go back to your app and start again, or open the sign-in page.</Text>
      <a className={buttonVariants({ variant: "outline" })} href="/login">
        Go to sign in
      </a>
    </Screen>
  );
}

export async function startApp(root: Root) {
  const path = window.location.pathname;
  if (path === "/login") {
    root.render(<Login />);
    return;
  }
  if (path === "/error" || path === "/unauthorized") {
    root.render(<ErrorScreen />);
    return;
  }

  root.render(
    <Screen title="Yopem Accounts">
      <Text role="status">Checking your session…</Text>
    </Screen>,
  );
  try {
    if (path === "/oidc/authorize") {
      if (!request.oidc) {
        root.render(<ErrorScreen />);
        return;
      }
      if (request.forceLogin || !(await signedIn())) {
        window.location.replace(request.loginPath);
        return;
      }
      if (await skipConsent().catch(() => false)) {
        await authorize();
        return;
      }
      root.render(<Consent />);
      return;
    }
    if (await signedIn()) {
      root.render(<Logout />);
      return;
    }
    window.location.replace(request.loginPath);
  } catch {
    root.render(<ErrorScreen />);
  }
}
