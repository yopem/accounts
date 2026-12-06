import babel from "@rolldown/plugin-babel"
import { createRequire as yopemCreateRequire } from "node:module"
import { fileURLToPath as yopemFileURLToPath } from "node:url"

const yopemSource = yopemFileURLToPath(new URL("./src", import.meta.url))
const yopemBabelPlugins = [["@stylexjs/babel-plugin", {
  aliases: { "@/*": [yopemSource + "/*"] },
  dev: process.env.NODE_ENV !== "production",
  runtimeInjection: false,
  treeshakeCompensation: true,
  unstable_moduleResolution: { type: "commonJS" },
}]]
const yopemPostcssPlugin = yopemCreateRequire(import.meta.url)("@stylexjs/postcss-plugin")({
  cwd: yopemFileURLToPath(new URL(".", import.meta.url)),
  include: ["src/**/*.{js,jsx,ts,tsx}", "app/**/*.{js,jsx,ts,tsx}"],
  babelConfig: {
    babelrc: false,
    parserOpts: { plugins: ["typescript", "jsx"] },
    plugins: yopemBabelPlugins,
  },
  useCSSLayers: true,
})
if (typeof yopemPostcssPlugin?.postcssPlugin !== "string")
  throw new Error("Invalid StyleX PostCSS plugin")
import react from "@vitejs/plugin-react"
import { defineConfig } from "vite"

export default defineConfig({
  plugins: [
    babel({ plugins: yopemBabelPlugins }),
react()],
  resolve: { alias: { "@": new URL("./src", import.meta.url).pathname } },

  css: { postcss: { plugins: [yopemPostcssPlugin] } }
})
