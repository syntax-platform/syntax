const arrivals = new Set<() => void>()

/** The lesson, or what stands in its place, is on the page (CourseRemakePage, lazyPage). */
export function lessonArrived(): void {
  for (const arrive of [...arrivals]) arrive()
}

/** Resolves when the next lesson arrives or after `limit` ms; returns a cancel function for unmount cleanup. */
export function nextLessonArrival(limit: number): { promise: Promise<void>; cancel: () => void } {
  let cancel = () => {}
  const promise = new Promise<void>(resolve => {
    let settled = false
    const done = () => {
      if (settled) return
      settled = true
      arrivals.delete(done)
      window.clearTimeout(timer)
      resolve()
    }
    const timer = window.setTimeout(done, limit)
    arrivals.add(done)
    cancel = done
  })
  return { promise, cancel }
}
