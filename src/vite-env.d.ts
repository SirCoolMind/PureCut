/// <reference types="vite/client" />

// Ambient module declarations for non-code imports.
// Vite handles the actual loading; these exist purely so the type checker can
// resolve side-effectful imports of assets referenced from TypeScript/JS.
declare module '*.vue' {
  import type { DefineComponent } from 'vue'
  const component: DefineComponent<Record<string, unknown>, Record<string, unknown>, unknown>
  export default component
}

interface ImportMetaEnv {
  /** Trackify server that receives feedback, e.g. https://trackify.example.com */
  readonly VITE_TRACKIFY_URL?: string
  /** PureCut's public feedback key in Trackify (starts with fbk_). Not a secret. */
  readonly VITE_TRACKIFY_KEY?: string
}

declare const __APP_BUILD_HASH__: string
declare const __APP_BUILD_TIME__: string
declare const __APP_VERSION__: string
