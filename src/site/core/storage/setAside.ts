import { logWarn } from '../log'

/**
 * Saved text that cannot be read would block every later save, so it moves to a key of its own and
 * the person can go on. Nothing is thrown away, and a backup carries it. False when there is no room
 * to keep the copy: the original then stays where it is.
 */
export function setAside(key: string): boolean {
  try {
    const raw = localStorage.getItem(key)
    if (raw === null) return true
    let to = key + '.unreadable'
    for (let n = 2; localStorage.getItem(to) !== null && localStorage.getItem(to) !== raw; n++) to = `${key}.unreadable.${n}`
    localStorage.setItem(to, raw)
    localStorage.removeItem(key)
    logWarn('app', 'storage.set_aside', 'Something saved here could not be read. It was kept aside and Syntax starts that list again. Download a backup to keep it.', { key: to })
    return true
  } catch {
    return false
  }
}
