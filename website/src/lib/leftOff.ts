/**
 * Where a signed-in person left off in the app: the part of the app's address after its base, or '' for Home. Null
 * when nobody is signed in on this browser. The website and the app share an origin, so the website reads what the
 * app saved (each key is in src/site/core/storage/saved.ts) and never writes it.
 *
 * Layout.astro puts this function's own text in the page's head, so the right words are there at the first paint.
 * Keep it free of imports and outside names.
 */
export function leftOff(storage: Pick<Storage, 'getItem'>): string | null {
  const read = (key: string) => {
    try {
      return JSON.parse(storage.getItem(key) ?? 'null')
    } catch {
      return null
    }
  }
  const saved = read('syntax.account.v3')
  const account = saved?.state?.account ?? saved
  const signedIn = account?.provider === 'clerk' && Boolean(account.displayName)
  if (!signedIn && read('syntax.demo.active.v1') !== 1) return null

  const courses = read('syntax.site.extensions.v1')
  const progress = read('syntax.site.progress.v1')
  if (!Array.isArray(courses) || !progress) return ''
  let last: { course: string; lesson: string | null; at: number; finished: string[] } | null = null
  for (const id of Object.keys(progress)) {
    const entry = progress[id]
    const at = entry?.lastOpenedAt
    if (typeof at !== 'number' || (last && last.at >= at)) continue
    if (!courses.some(course => course?.id === id)) continue
    last = { course: id, lesson: entry.lastOpenedLessonId ?? null, at, finished: entry.completedLessonIds ?? [] }
  }
  // A finished lesson has nothing to go back to. Home leads with the next one.
  if (!last || !last.lesson || last.finished.includes(last.lesson)) return ''
  return `#/course/${encodeURIComponent(last.course)}/lesson/${encodeURIComponent(last.lesson)}`
}
