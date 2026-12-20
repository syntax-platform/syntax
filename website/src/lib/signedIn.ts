/**
 * Whether someone is signed in to the app in this browser, or trying its demo. The website and the app share an
 * origin, so the website reads what the app saved (each key is in src/site/core/storage/saved.ts) and never writes it.
 * Signed in, the start buttons say Continue Learning; they always open the app at Home, whose Continue card leads on.
 *
 * Layout.astro puts this function's own text in the page's head, so the right words are there at the first paint.
 * Keep it free of imports and outside names.
 */
export function signedIn(storage: Pick<Storage, 'getItem'>): boolean {
  const read = (key: string) => {
    try {
      return JSON.parse(storage.getItem(key) ?? 'null')
    } catch {
      return null
    }
  }
  const saved = read('syntax.account.v3')
  const account = saved?.state?.account ?? saved
  return (account?.provider === 'clerk' && Boolean(account.displayName)) || read('syntax.demo.active.v1') === 1
}
