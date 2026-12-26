// How long the page itself stood still while Chrome cleared its memory, read from a trace.

/** `toplevel` says which file of Chrome's asked for each task, `v8` names what is cleared in the middle of another one. */
export const CLEARING = ['toplevel', 'v8']
const isTask = event => /RunTask$/.test(event.name)
const clears = event => (isTask(event) ? /^v8\/src\/heap\//.test(event.args?.src_file ?? '') : /^(?:MajorGC|MinorGC|V8\.GC)/.test(event.name))

/** In ms. What lies inside another is counted once, and other threads, which hold up nobody, not at all. */
export function clearingIn(events) {
  const mains = events.filter(event => event.name === 'thread_name' && event.args?.name === 'CrRendererMain').map(({ pid, tid }) => {
    const all = events.filter(event => event.pid === pid && event.tid === tid && event.ph === 'X')
    return { all, busy: all.filter(isTask).reduce((sum, { dur = 0 }) => sum + dur, 0) }
  })
  // Chrome keeps an empty page or two in hand. The one that worked is the one that was pressed.
  const page = mains.sort((a, b) => b.busy - a.busy)[0]
  if (!page) throw new Error('The trace has no page in it.')
  let until = 0
  let sum = 0
  for (const { ts, dur = 0 } of page.all.filter(clears).sort((a, b) => a.ts - b.ts)) {
    sum += Math.max(0, ts + dur - Math.max(ts, until))
    until = Math.max(until, ts + dur)
  }
  return sum / 1000
}
