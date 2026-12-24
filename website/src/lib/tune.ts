/** The page at the top. A hand shows that it moves and stops short of the answer; from then on it is the visitor's. */
export function tune(form: HTMLFormElement) {
  const input = form.querySelector('input')!
  const hand = form.querySelector<HTMLElement>('.hand')!
  const line = form.querySelector('.curve.yours')!
  const solved = form.querySelector<HTMLElement>('.solved')!
  const target = Number(form.dataset.target)
  const by = input.step
  let frame = 0
  let touched = false

  function draw(f: number) {
    let d = ''
    for (let i = 0; i <= 160; i++) d += `${i ? 'L' : 'M'}${i * 2.5} ${(80 - 44 * Math.sin((2 * Math.PI * f * i) / 8000)).toFixed(2)}`
    line.setAttribute('d', d)
    form.querySelector('output')!.textContent = String(Math.round(f / 50) * 50)
    input.parentElement!.style.setProperty('--now', String(f))
  }
  function stop() {
    touched = true
    cancelAnimationFrame(frame)
    input.step = by
    hand.hidden = true
  }
  function moved() {
    stop()
    draw(input.valueAsNumber)
    const right = input.valueAsNumber === target
    if (right === !solved.hidden) return
    solved.hidden = !right
    form.querySelector<HTMLElement>('.hint')!.hidden = right
    form.toggleAttribute('data-solved', right)
    if (right) form.dispatchEvent(new Event('solved', { bubbles: true }))
  }
  form.addEventListener('submit', event => event.preventDefault())
  input.addEventListener('input', moved)
  input.addEventListener('pointerdown', stop)
  input.addEventListener('focus', stop)

  if (matchMedia('(prefers-reduced-motion: reduce)').matches) return
  /** From where to where, and how long, in milliseconds. */
  const WAY = [[200, 200, 500], [200, 640, 1300], [640, 640, 250], [640, 120, 1500], [120, 120, 250], [120, 220, 700]] as const
  const show = () => {
    if (touched) return
    hand.hidden = false
    hand.dataset.shut = ''
    // Between its steps as well while the hand is on it.
    input.step = 'any'
    let [part, from] = [0, performance.now()]
    const step = (now: number) => {
      const [a, b, time] = WAY[part]!
      const k = Math.min(1, (now - from) / time)
      input.valueAsNumber = a + (b - a) * (k < 0.5 ? 2 * k * k : 1 - (2 - 2 * k) ** 2 / 2)
      draw(input.valueAsNumber)
      if (k === 1) [part, from] = [part + 1, now]
      if (part < WAY.length) frame = requestAnimationFrame(step)
      else {
        input.step = by
        input.value = '200'
        draw(200)
        delete hand.dataset.shut
        hand.animate([{ opacity: 1 }, { opacity: 0, translate: '14px 34px' }], { duration: 350, delay: 150, fill: 'forwards' }).finished.then(() => { hand.hidden = true }, () => {})
      }
    }
    frame = requestAnimationFrame(step)
  }
  new IntersectionObserver((entries, watch) => {
    if (!entries.some(entry => entry.isIntersecting)) return
    watch.disconnect()
    setTimeout(show, 900)
  }, { threshold: 0.9 }).observe(input)
}
