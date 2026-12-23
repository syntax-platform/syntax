/// <reference types="vite/client" />

interface ImportMetaEnv {
  readonly VITE_SYNTAX_CHANNEL?: string
  readonly VITE_SYNTAX_BUILD?: string
  /** Release or package version (for example "0.1.0"), set at build time by vite.config.ts. */
  readonly VITE_SYNTAX_VERSION?: string
  readonly VITE_RELEASE_TAG?: string
  /** Canonical Stable and Beta app origins, derived from address.ts at build time. */
  readonly VITE_SYNTAX_APP_ORIGIN?: string
  readonly VITE_SYNTAX_BETA_ORIGIN?: string
  /** Short git commit, set at build time by vite.config.ts. */
  readonly VITE_SYNTAX_COMMIT?: string
  /** The landing page, set by vite.config.ts from ADDRESS in address.ts. */
  readonly VITE_SYNTAX_WEBSITE_URL?: string
  /** '1' when the build carries Classic (scripts/classic.mjs), set by vite.config.ts from SYNTAX_CLASSIC. */
  readonly VITE_SYNTAX_CLASSIC?: string
  readonly VITE_CLERK_PUBLISHABLE_KEY?: string
  /** '1' in a Dev build and from the dev server: it has Dev's own account and data (scripts/dev-home.mjs). */
  readonly VITE_SYNTAX_DEV_HOME?: string
  /** '1' from the dev server only: a course server runs beside the app (scripts/dev-server.mjs). */
  readonly VITE_SYNTAX_DEV_SERVER?: string
  readonly VITE_SYNTAX_SERVER_URL?: string
  /** The link a person adds in their AI to connect it to Syntax. */
  /** "1" brings back School and classes, which are put away for now (DECISIONS N87). */
}

interface ImportMeta {
  readonly env: ImportMetaEnv
}
