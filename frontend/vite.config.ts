import babel from "@rolldown/plugin-babel"
import stylexPostcss from "@stylexjs/postcss-plugin"
import react from "@vitejs/plugin-react"
import fmtConfig from "@yopem/oxfmt-config/config"
import baseLintConfig from "@yopem/oxlint-config"
import reactLintConfig from "@yopem/oxlint-config/react"
import { fileURLToPath } from "node:url"
import { defineConfig } from "vite-plus"

export default defineConfig(({ command }) => {
  const source = fileURLToPath(new URL("./src", import.meta.url))

  const plugins = [
    [
      "@stylexjs/babel-plugin",
      {
        aliases: { "@/*": [`${source}/*`] },
        dev: command === "serve",
        runtimeInjection: false,
        treeshakeCompensation: true,
        unstable_moduleResolution: { type: "commonJS" },
      },
    ],
  ]

  return {
    fmt: fmtConfig,
    lint: {
      extends: [baseLintConfig, reactLintConfig],
      options: baseLintConfig.options,
      ignorePatterns: ["node_modules/**", "dist/**"],
      jsPlugins: [{ name: "yopem-ui", specifier: "@yopem-ui/oxlint-plugin" }],
      rules: {
        "yopem-ui/enforce-styling-methods": "error",
        "yopem-ui/no-restyle": "error",
        "yopem-ui/no-raw-stylex-colors": "error",
        "yopem-ui/prefer-layout-primitives": "error",
        "yopem-ui/static-stylex": "error",
      },
      overrides: [
        {
          files: ["src/components/ui/**/*.{tsx,jsx}"],
          rules: {
            "yopem-ui/enforce-styling-methods": "off",
            "yopem-ui/no-restyle": "off",
            "yopem-ui/no-raw-stylex-colors": "off",
            "yopem-ui/prefer-layout-primitives": "off",
            "yopem-ui/static-stylex": "off",
          },
        },
      ],
    },
    plugins: [babel({ plugins }), react()],
    resolve: { alias: { "@": source } },
    css: {
      postcss: {
        plugins: [
          stylexPostcss({
            cwd: fileURLToPath(new URL(".", import.meta.url)),
            include: ["src/**/*.{js,jsx,ts,tsx}"],
            babelConfig: {
              babelrc: false,
              parserOpts: { plugins: ["typescript", "jsx"] },
              plugins,
            },
            useCSSLayers: true,
          }),
        ],
      },
    },
  }
})
