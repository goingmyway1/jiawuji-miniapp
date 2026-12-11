/// <reference types="vite/client" />

declare module '*.vue' {
  import type { DefineComponent } from 'vue'
  const component: DefineComponent<Record<string, unknown>, Record<string, unknown>, unknown>
  export default component
}

interface ImportMetaEnv {
  readonly VITE_API_BASE_URL?: string
  readonly VITE_SUBSCRIBE_TMPL_STOCK?: string
  readonly VITE_SUBSCRIBE_TMPL_EXPIRY?: string
  readonly VITE_SUBSCRIBE_TMPL_FAMILY?: string
}

interface ImportMeta {
  readonly env: ImportMetaEnv
}
