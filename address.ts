/**
 * Where Syntax lives on the web. This one line decides every address: the website's and the app's.
 *
 * - An address with a path, like today's, puts the website there and the app under it, at `app/`.
 * - A bare domain, like `https://syntax.example/`, puts the website on the domain and the app on `app.` in front of it.
 *
 * Moving to a new domain is this line and nothing else in the code. What else the move needs, above all carrying
 * saved progress over, is in docs/running/addresses.md.
 */
export const ADDRESS = 'https://syntax-platform.github.io/syntax/'

export interface Addresses {
  /** The website: the landing page and the docs. */
  website: string
  /** The app. */
  app: string
  /** The path the website's files are served under. */
  websiteBase: string
  /** The path the app's files are served under, on the app's own host. */
  appBase: string
}

/** Every address that follows from one. */
export function addressesFor(address: string): Addresses {
  const url = new URL(address)
  const path = url.pathname.endsWith('/') ? url.pathname : `${url.pathname}/`
  if (path !== '/') return { website: url.origin + path, app: `${url.origin}${path}app/`, websiteBase: path, appBase: `${path}app/` }
  return { website: `${url.origin}/`, app: `${url.protocol}//app.${url.host}/`, websiteBase: '/', appBase: '/' }
}

/**
 * The addresses a build uses. `SYNTAX_ADDRESS` stands in for the line above, to try another address without
 * changing it. `VITE_BASE`, which the release and preview workflows set, serves the whole build under that path on
 * whatever host serves it, with the app at `app/` under it.
 */
export function buildAddresses(env: Record<string, string | undefined>): Addresses {
  if (env.SYNTAX_ADDRESS) return addressesFor(env.SYNTAX_ADDRESS)
  if (env.VITE_BASE) {
    const base = `/${env.VITE_BASE.replace(/^\/+|\/+$/g, '')}/`.replace('//', '/')
    return { website: base, app: `${base}app/`, websiteBase: base, appBase: `${base}app/` }
  }
  return addressesFor(ADDRESS)
}
