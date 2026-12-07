import type { ReactNode } from "react"

import * as stylex from "@stylexjs/stylex"

import { Box } from "@/components/ui/box"
import { BrandLogo } from "@/components/ui/brand-logo"
import { Heading } from "@/components/ui/heading"
import { HStack } from "@/components/ui/hstack"
import { Stack } from "@/components/ui/stack"
import { Text } from "@/components/ui/text"
import { tokens } from "@/styles/tokens.stylex"

const enter = stylex.keyframes({
  from: { opacity: 0, transform: "translateY(0.375rem)" },
  to: { opacity: 1, transform: "translateY(0)" },
})

const styles = stylex.create({
  formSide: {
    display: "grid",
    alignContent: "center",
    justifyItems: "center",
    paddingBlock: "2.5rem",
    paddingInline: "1.5rem",
  },
  form: {
    inlineSize: "100%",
    maxInlineSize: "23rem",
    animationName: {
      default: enter,
      "@media (prefers-reduced-motion: reduce)": "none",
    },
    animationDuration: "220ms",
    animationTimingFunction: "ease-out",
  },
  identity: {
    paddingBlockEnd: "1.5rem",
    borderBlockEnd: `1px solid ${tokens["--border"]}`,
    marginBlockEnd: "0.5rem",
  },
})

export function LoginScreen({ children }: { children: ReactNode }) {
  return (
    <Box render={<main />} className={stylex.props(styles.formSide).className}>
      <Box className={stylex.props(styles.form).className} data-enter="">
        <Stack>
          <Box className={stylex.props(styles.identity).className}>
            <HStack>
              <BrandLogo />
              <Text>Yopem Accounts</Text>
            </HStack>
          </Box>
          <Heading render={<h1>Sign in</h1>} />
          {children}
        </Stack>
      </Box>
    </Box>
  )
}
