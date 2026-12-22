/** The order a square of four by four pixels is filled in, as the pictures' own shading does it. */
const ORDER = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5]
const TAKES = 620

const loaded = new Map<string, Promise<HTMLImageElement>>()
export function picture(url: string): Promise<HTMLImageElement> {
  let image = loaded.get(url)
  if (!image) {
    const el = new Image()
    el.src = url
    loaded.set(url, (image = el.decode().then(() => el)))
  }
  return image
}

/** One world comes apart into pixels, from the left, over the next one. Resolves when the new one stands. */
export function dissolve(land: HTMLElement, old: HTMLImageElement): Promise<void> {
  land.querySelector('.veil')?.remove()
  const veil = document.createElement('canvas')
  veil.className = 'veil'
  const [w, h] = [(veil.width = old.naturalWidth), (veil.height = old.naturalHeight)]
  const ctx = veil.getContext('2d')!
  ctx.drawImage(old, 0, 0)
  land.prepend(veil)
  const from = performance.now()
  // Only what the window shows is worth a sweep.
  const seen = document.documentElement.clientWidth / (land.clientWidth / w)
  const left = (w - seen) / 2
  let was = 0
  return new Promise(resolve => {
    const step = (now: number) => {
      const k = Math.min(1, (now - from) / TAKES)
      for (let x = Math.max(0, Math.floor(left)); x < left + seen; x++) {
        const at = (p: number) => (p * 1.8 - (x - left) / seen * 0.8) * 16
        const [before, after] = [at(was), at(k)]
        for (let cell = 0; cell < 4; cell++) {
          const order = ORDER[cell * 4 + (x & 3)]!
          if (order < before || order >= after) continue
          for (let y = cell; y < h; y += 4) ctx.clearRect(x, y, 1, 1)
        }
      }
      was = k
      if (k < 1) return void requestAnimationFrame(step)
      veil.remove()
      resolve()
    }
    requestAnimationFrame(step)
  })
}
