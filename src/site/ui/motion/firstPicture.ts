/**
 * Holds what has just begun to move until its first picture is on the screen. A phone takes a tenth of a second to paint one,
 * and the clock would run on meanwhile: the larger part of a movement was over before any of it was seen.
 */
export function fromFirstPicture(begun: readonly Animation[]): Promise<void> {
  for (const item of begun) item.pause()
  return new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(() => {
    // One that was turned round or taken over meanwhile has another in its place.
    for (const item of begun) if (item.playState === 'paused') item.play()
    resolve()
  })))
}
