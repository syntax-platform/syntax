const [ACROSS, DOWN] = [8, 6]
const FRAMES = ACROSS * DOWN
/** Pictures in a second when nobody touches it. */
const REST = 5

/** Turns the planet that is shown, only while it is seen. It can be spun by hand, and slows down again by itself. */
export function spin(place: HTMLElement) {
  const calm = matchMedia('(prefers-reduced-motion: reduce)').matches
  const planets = [...place.querySelectorAll<HTMLElement>('.world-of')]
  let at = 0
  let speed = calm ? 0 : REST
  let shown = -1
  let held = false
  let seen = false
  let frame = 0
  let last = 0

  function draw() {
    const now = ((Math.floor(at) % FRAMES) + FRAMES) % FRAMES
    if (now === shown) return
    shown = now
    for (const planet of planets) planet.style.backgroundPosition = `${((now % ACROSS) / (ACROSS - 1)) * 100}% ${(Math.floor(now / ACROSS) / (DOWN - 1)) * 100}%`
  }
  function tick(now: number) {
    const dt = Math.min(0.05, (now - last) / 1000)
    last = now
    if (!held) {
      at += speed * dt
      speed += ((calm ? 0 : REST) - speed) * Math.min(1, dt * 1.1)
      draw()
    }
    frame = seen && (!calm || Math.abs(speed) > 0.5) ? requestAnimationFrame(tick) : 0
  }
  function wake() {
    if (frame || !seen) return
    last = performance.now()
    frame = requestAnimationFrame(tick)
  }

  for (const planet of planets)
    planet.addEventListener('pointerdown', event => {
      if (event.button !== 0) return
      event.preventDefault()
      planet.setPointerCapture(event.pointerId)
      held = true
      speed = 0
      let [x, time] = [event.clientX, event.timeStamp]
      const move = (to: PointerEvent) => {
        // Half a turn from one edge to the other, as if the hand lay on it.
        const step = ((to.clientX - x) / planet.offsetWidth) * (FRAMES / 2) * -1
        const passed = Math.max(1, to.timeStamp - time) / 1000
        at += step
        speed = Math.max(-140, Math.min(140, speed * 0.6 + (step / passed) * 0.4))
        ;[x, time] = [to.clientX, to.timeStamp]
        draw()
      }
      planet.addEventListener('pointermove', move)
      planet.addEventListener('lostpointercapture', end => {
        planet.removeEventListener('pointermove', move)
        held = false
        if (end.timeStamp - time > 90) speed = 0
        wake()
      }, { once: true })
    })

  new IntersectionObserver(([entry]) => {
    seen = entry!.isIntersecting
    wake()
  }).observe(place.querySelector('.worlds')!)
}
