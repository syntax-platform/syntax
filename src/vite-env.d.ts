/// <reference types="vite/client" />

interface ImportMetaEnv {
  readonly VITE_SYNTAX_CHANNEL?: string
  readonly VITE_SYNTAX_SAMPLES?: string
}

interface ImportMeta {
  readonly env: ImportMetaEnv
}
