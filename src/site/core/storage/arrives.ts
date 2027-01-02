const MARK = /[?&]carry=1$/

/** Whether this visit was sent here from app.syntax1.one with something to bring. Takes the mark off the address. */
export function arrivesWithSaved(): boolean {
  const { pathname, search, hash } = window.location
  if (!MARK.test(search)) return false
  window.history.replaceState(window.history.state, '', pathname + search.replace(MARK, '') + hash)
  return true
}
