/** Two questions on one clock. The second looks impossible until the first one is understood. */
export const FROM = 10
export const STEPS = [
  { ask: 'It is 10 o’clock. Turn the hand 4 hours on.', wait: 4, stops: 2, yes: '10, 11, 12, 1, 2. After 12 a clock starts again.' },
  { ask: 'It is 10 o’clock again. Where is the hand 100 hours later?', wait: 100, stops: 2, yes: '2 again! 96 of the hours are 8 whole turns. Only 4 are left.' },
] as const

/** Whether the hand is right, and why: from where it was put, so that it says what went wrong. */
export function check(step: number, hour: number): { right: boolean; why: string } {
  const { stops, yes } = STEPS[step]!
  if (hour === stops) return { right: true, why: yes }
  if (step === 1) return { right: false, why: hour === FROM ? '96 hours bring it back to 10. How many are left?' : 'Every 12 hours it is back at 10. How many are left after that?' }
  if (hour === FROM) return { right: false, why: 'The hand has not moved yet. Pull it round.' }
  if (hour === 6) return { right: false, why: 'That is 4 hours back. Go the other way.' }
  if (hour === 4) return { right: false, why: '4 is how long you wait. Count on from 10.' }
  const gone = (hour - FROM + 12) % 12
  return { right: false, why: `That is ${gone} ${gone === 1 ? 'hour' : 'hours'} on. ${gone < 4 ? 'Go further.' : 'Too far.'}` }
}

const DEGREES = 30

/** The page it is on: the hand is pulled round or moved with the arrow keys, and Check says why. */
export function clock(box: HTMLElement) {
  const face = box.querySelector<SVGSVGElement>('.clock')!
  const hand = face.querySelector<SVGGElement>('.needle')!
  const trail = face.querySelector<SVGCircleElement>('.trail')!
  const [ask, title, why] = ['.question', '.verdict b', '.verdict span'].map(at => box.querySelector<HTMLElement>(at)!) as [HTMLElement, HTMLElement, HTMLElement]
  const key = box.querySelector<HTMLButtonElement>('.check')!
  const more = box.querySelector<HTMLAnchorElement>('.more')!
  const pieces = [...box.querySelectorAll<HTMLElement>('.piece')]
  const calm = matchMedia('(prefers-reduced-motion: reduce)').matches
  let step = 0
  /** Degrees on from where it began: more than a turn when it has gone round. */
  let turned = 0
  let held = false

  const hourOf = (degrees: number) => ((((FROM - 1 + Math.round(degrees / DEGREES)) % 12) + 12) % 12) + 1

  function put(degrees: number) {
    turned = degrees
    hand.style.transform = `rotate(${FROM * DEGREES + degrees}deg)`
    const part = Math.min(1, Math.abs(degrees) / 360)
    trail.style.strokeDasharray = `${part} 1`
    trail.style.transform = `rotate(${FROM * DEGREES - 90 + (degrees < 0 ? degrees : 0)}deg)`
    const hour = hourOf(degrees)
    hand.setAttribute('aria-valuenow', String(hour))
    hand.setAttribute('aria-valuetext', `${hour} o’clock`)
  }

  function glide(to: number, ms: number): Promise<void> {
    if (calm) return Promise.resolve(put(to))
    const from = turned
    const began = performance.now()
    return new Promise(done => {
      const move = (now: number) => {
        const k = Math.min(1, (now - began) / ms)
        put(from + (to - from) * (k < 0.5 ? 2 * k * k : 1 - (2 - 2 * k) ** 2 / 2))
        if (k < 1) requestAnimationFrame(move)
        else done()
      }
      requestAnimationFrame(move)
    })
  }

  function tell(state: '' | 'wrong' | 'right', heading: string, text: string) {
    box.dataset.is = state
    title.textContent = heading
    why.textContent = text
  }

  const angleAt = (event: PointerEvent) => {
    const { left, top, width, height } = face.getBoundingClientRect()
    return (Math.atan2(event.clientY - top - height / 2, event.clientX - left - width / 2) * 180) / Math.PI
  }
  let last = 0
  face.addEventListener('pointerdown', event => {
    if (box.dataset.is === 'right') return
    event.preventDefault()
    face.setPointerCapture(event.pointerId)
    held = true
    last = angleAt(event)
    // Pressed away from the hand, the hand comes to the finger the short way.
    const away = ((last + 90 - (FROM * DEGREES + turned)) % 360 + 540) % 360 - 180
    put(turned + away)
    if (box.dataset.is) tell('', 'Your Turn', 'Pull the hand round.')
  })
  face.addEventListener('pointermove', event => {
    if (!held) return
    const now = angleAt(event)
    put(turned + ((now - last + 540) % 360) - 180)
    last = now
  })
  const drop = () => {
    if (!held) return
    held = false
    void glide(Math.round(turned / DEGREES) * DEGREES, 120)
  }
  face.addEventListener('pointerup', drop)
  face.addEventListener('pointercancel', drop)
  hand.addEventListener('keydown', event => {
    const way = { ArrowRight: 1, ArrowUp: 1, ArrowLeft: -1, ArrowDown: -1 }[event.key]
    if (!way || box.dataset.is === 'right') return
    event.preventDefault()
    if (box.dataset.is) tell('', 'Your Turn', 'Pull the hand round.')
    put(Math.round(turned / DEGREES) * DEGREES + way * DEGREES)
  })

  key.addEventListener('click', async () => {
    if (box.dataset.is === 'right') {
      step = 1
      ask.textContent = STEPS[1].ask
      key.firstElementChild!.textContent = 'Check'
      tell('', 'Your Turn', 'Pull the hand round.')
      await glide(turned % 360 > 0 ? turned - (turned % 360) : turned, 420)
      put(0)
      return
    }
    const { right, why: reason } = check(step, hourOf(turned))
    if (!right) return tell('wrong', 'Not Yet', reason)
    if (step === 1) {
      // Every one of the hundred hours goes by.
      key.disabled = true
      box.dataset.is = 'right'
      put(0)
      await glide(100 * DEGREES, 3200)
      key.hidden = true
      more.hidden = false
    }
    tell('right', 'Yes!', reason)
    pieces[step]!.dataset.done = ''
    if (step === 0) key.firstElementChild!.textContent = 'Now a Hard One'
  })
  put(0)
}
