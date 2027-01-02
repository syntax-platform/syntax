/** Show All Courses, under More in the Library. */
const KEY = 'syntax.library.shows-all.v1'

export function readShowsAll(): boolean {
  try {
    return localStorage.getItem(KEY) === 'yes'
  } catch {
    return false
  }
}

export function saveShowsAll(on: boolean): void {
  try {
    if (on) localStorage.setItem(KEY, 'yes')
    else localStorage.removeItem(KEY)
  } catch {
    // It still changes; it is only not remembered.
  }
}
