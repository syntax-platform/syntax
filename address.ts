/**
 * Where Syntax lives on the web. This one line decides every address: the website is on the domain and the app is on
 * `app.` in front of it. See docs/running/addresses.md.
 */
export const ADDRESS = 'https://syntax1.one/'

interface Addresses {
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
  return { website: `${url.origin}/`, app: `${url.protocol}//app.${url.host}/`, websiteBase: '/', appBase: '/' }
}

/**
 * The addresses a build uses. `SYNTAX_ADDRESS` stands in for the line above, to try another address without
 * changing it. `VITE_BASE`, which the preview workflow sets, serves the whole build under that path on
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
