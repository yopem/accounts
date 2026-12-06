import "@/styles/styles.css"
import "@fontsource-variable/geist"
import "@fontsource-variable/geist-mono"
import * as stylex from "@stylexjs/stylex"
import { createRoot } from "react-dom/client"

import {
  darkTheme,
  lightTheme,
  rootStyles,
  themeMarker,
  tokens,
} from "@/styles/tokens.stylex"

import { startApp } from "./bootstrap"

const styles = stylex.create({
  login: {
    backgroundColor: tokens["--background"],
    minBlockSize: "100dvb",
    display: "grid",
    alignItems: "center",
  },
  page: {
    backgroundColor: tokens["--muted"],
    display: "grid",
    alignItems: "center",
    justifyContent: "center",
    gridTemplateColumns: "minmax(0, 25rem)",
    padding: `calc(${tokens["--spacing"]} * 6)`,
    minBlockSize: "100dvb",
    overflowWrap: "anywhere",
  },
})

function initialize() {
  const systemTheme = window.matchMedia("(prefers-color-scheme: dark)")
  let themeClasses: string[] = []

  function applyTheme() {
    const root = document.documentElement
    const theme = systemTheme.matches ? darkTheme : lightTheme
    const props = stylex.props(themeMarker, theme, rootStyles.html)
    root.classList.remove(...themeClasses)
    themeClasses = props.className?.split(" ").filter(Boolean) ?? []
    root.classList.add(...themeClasses)
    root.dataset.theme = systemTheme.matches ? "dark" : "light"
    root.style.colorScheme = root.dataset.theme
  }

  applyTheme()
  systemTheme.addEventListener("change", applyTheme)

  const root = document.getElementById("root")

  if (!root) throw new Error("Missing application root")
  root.className =
    stylex.props(
      window.location.pathname === "/login" ? styles.login : styles.page,
    ).className ?? ""
  void startApp(createRoot(root))
}

initialize()
