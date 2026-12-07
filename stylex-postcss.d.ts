declare module "@stylexjs/postcss-plugin" {
  import type babel from "@rolldown/plugin-babel"
  import type { Plugin } from "postcss"

  interface StylexPostcssOptions {
    cwd: string
    include: string[]
    babelConfig: {
      babelrc: boolean
      parserOpts: { plugins: string[] }
      plugins: NonNullable<Parameters<typeof babel>[0]>["plugins"]
    }
    useCSSLayers: boolean
  }

  export default function stylexPostcss(options: StylexPostcssOptions): Plugin
}
