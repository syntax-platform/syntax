/// <reference types="vite/client" />

interface ImportMetaEnv {
  readonly VITE_SYNTAX_CHANNEL?: string
  readonly VITE_SYNTAX_SAMPLES?: string
  readonly VITE_SYNTAX_BUILD?: string
  /** Short git commit, set at build time by vite.config.ts. */
  readonly VITE_SYNTAX_COMMIT?: string
  readonly VITE_CLERK_PUBLISHABLE_KEY?: string
}

interface ImportMeta {
  readonly env: ImportMetaEnv
}
