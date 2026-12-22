/**
 * Holds newly created Web Animations at frame 0 until the next compositor-ready frame,
 * then starts them together. On a fast device that adds at most one vsync; on a slow or
 * throttled CPU it prevents layout and first-paint work from eating the start of the curve.
 */
export function startSynced(animations: readonly Animation[], isStillCurrent: () => boolean): () => void {
  if (animations.length === 0) return () => {}
  for (const animation of animations) {
    animation.currentTime = 0
    animation.pause()
  }

  let cancelled = false
  let frameId = 0

  const start = () => {
    frameId = 0
    if (cancelled || !isStillCurrent()) return
    for (const animation of animations) {
      animation.play()
    }
  }

  if (typeof requestAnimationFrame === 'function') {
    frameId = requestAnimationFrame(start)
  } else {
    start()
  }

  return () => {
    cancelled = true
    if (frameId && typeof cancelAnimationFrame === 'function') cancelAnimationFrame(frameId)
    for (const animation of animations) animation.cancel()
  }
}
