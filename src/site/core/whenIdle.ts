/** Does something nobody is waiting for once the browser has nothing else to do. Returns the way to call it off. */
export function whenIdle(run: () => void): () => void {
  if (typeof requestIdleCallback !== 'function') {
    const timer = window.setTimeout(run, 1500)
    return () => window.clearTimeout(timer)
  }
  const id = requestIdleCallback(run, { timeout: 8000 })
  return () => cancelIdleCallback(id)
}
