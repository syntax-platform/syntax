/** Dust where the two come down, and once they are down each can be lifted and let go again. */
export function moon(form: HTMLFormElement) {
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) return
  const things = [...form.querySelectorAll<HTMLElement>('.thing')]
  const pixel = () => Number.parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--p'))
  const down = () => form.hasAttribute('data-down')

  function puff(thing: HTMLElement, hard: number) {
    const p = pixel()
    for (let i = 0; i < 12; i++) {
      const bit = document.createElement('i')
      const side = i % 2 ? 1 : -1
      const out = side * (10 + Math.random() * 26) * hard
      const up = -(3 + Math.random() * 16) * hard
      bit.className = 'puff'
      bit.style.left = `${thing.offsetLeft + thing.offsetWidth / 2 + moved(thing).x + side * Math.random() * 8 * p}px`
      thing.parentElement!.append(bit)
      // There is no air to hold it up either: it goes up and comes down as they do.
      const at = (k: number) => `${out * p * k}px ${up * p * 4 * k * (1 - k)}px`
      bit.animate(Array.from({ length: 9 }, (_, k) => ({ translate: at(k / 8), opacity: k < 7 ? 1 : 0 })), { duration: 620 + Math.random() * 380 }).finished.then(() => bit.remove(), () => bit.remove())
    }
    thing.parentElement!.animate([{ translate: '0 0' }, { translate: `0 ${p * hard}px` }, { translate: '0 0' }], { duration: 130 })
  }

  const moved = (thing: HTMLElement) => ({ x: Number(thing.dataset.x ?? 0), y: Number(thing.dataset.y ?? 0) })
  function put(thing: HTMLElement, x: number, y: number) {
    thing.dataset.x = String(x)
    thing.dataset.y = String(y)
    thing.style.translate = x || y ? `${x}px ${y}px` : ''
  }

  for (const thing of things) {
    thing.addEventListener('transitionend', event => {
      if (event.target !== thing || event.propertyName !== 'translate' || !form.querySelector('input:checked')) return
      puff(thing, Number(thing.dataset.hard ?? 1))
      form.dataset.down = ''
    })
    thing.addEventListener('pointerdown', event => {
      if (event.button !== 0 || !down()) return
      event.preventDefault()
      thing.setPointerCapture(event.pointerId)
      const from = moved(thing)
      const reach = pixel() * 150
      const move = (to: PointerEvent) => {
        thing.style.transition = 'none'
        put(thing, Math.max(-reach * 0.5, Math.min(reach * 0.5, from.x + to.clientX - event.clientX)), Math.max(-reach, Math.min(0, from.y + to.clientY - event.clientY)))
      }
      thing.addEventListener('pointermove', move)
      thing.addEventListener('lostpointercapture', () => {
        thing.removeEventListener('pointermove', move)
        const { x, y } = moved(thing)
        if (!y) return
        // From twice as high it takes the square root of two as long, as from the start.
        const high = pixel() * Number.parseFloat(getComputedStyle(form).getPropertyValue('--high'))
        const time = Number.parseFloat(getComputedStyle(form).getPropertyValue('--fall')) * Math.sqrt(-y / high)
        thing.dataset.hard = String(Math.min(1.3, Math.sqrt(-y / high)))
        thing.style.transition = `translate ${time}s cubic-bezier(0.33, 0, 0.67, 0.33)`
        put(thing, x, 0)
        if (!x) thing.style.translate = '0 0'
      }, { once: true })
    })
  }
  form.addEventListener('reset', () => {
    delete form.dataset.down
    for (const thing of things) {
      thing.removeAttribute('style')
      for (const key of ['x', 'y', 'hard']) delete thing.dataset[key]
    }
  })
}
