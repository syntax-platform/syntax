/// <reference types="vite/client" />

interface ImportMetaEnv {
  readonly VITE_SYNTAX_CHANNEL?: string
  readonly VITE_SYNTAX_BUILD?: string
  /** Short git commit, set at build time by vite.config.ts. */
  readonly VITE_SYNTAX_COMMIT?: string
  /** The landing page, set by vite.config.ts from ADDRESS in address.ts. */
  readonly VITE_SYNTAX_WEBSITE_URL?: string
  readonly VITE_CLERK_PUBLISHABLE_KEY?: string
  /** Set by the dev server only (scripts/dev-server.mjs): open signed in as the dev account. */
  readonly VITE_SYNTAX_DEV_ACCOUNT?: string
  readonly VITE_SYNTAX_SERVER_URL?: string
  /** The link a person adds in their AI to connect it to Syntax. */
  readonly VITE_SYNTAX_CONNECT_URL?: string
  /** "1" brings back School and classes, which are put away for now (DECISIONS N87). */
}

interface ImportMeta {
  readonly env: ImportMetaEnv
}
