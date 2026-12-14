import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react'
import { CapsuleControl, type CapsuleChoice } from '../components/capsule/CapsuleControl'
import type { ColorModePreference } from '../core/theme/colorMode'
import { Sema3D, type Sema3DHandle, type Sema3DLoop, type Sema3DOneOff, type SemaTurnAxis } from '../sema/three/Sema3D'
import type { LightSide } from '../sema/three/scene'
import { Button } from '../ui/action'
import { Island, IslandHeader } from '../ui/island'
import './devSema3D.css'

/**
 * The trial page for Sema in 3D: one onboarding moment, every move on its own, and the finish of a course.
 * A dev page: it shows on dev builds and on pull request previews only.
 */

export interface DevSema3DPageProps {
  colorMode?: ColorModePreference
  onChangeColorMode?: (next: ColorModePreference) => void
}

const THEME_CHOICES: readonly CapsuleChoice<'light' | 'dark'>[] = [
  { value: 'light', label: 'Light' },
  { value: 'dark', label: 'Dark' },
]

const LIGHT_CHOICES: readonly CapsuleChoice<LightSide>[] = [
  { value: 'left', label: 'Lit From Left', ariaLabel: 'Light from the left' },
  { value: 'top', label: 'Above', ariaLabel: 'Light from above' },
  { value: 'right', label: 'Right', ariaLabel: 'Light from the right' },
]

const LOOP_CHOICES: readonly CapsuleChoice<Sema3DLoop>[] = [
  { value: 'idle', label: 'Idle' },
  { value: 'think', label: 'Think' },
  { value: 'sleepy', label: 'Sleepy' },
]

const ONE_OFFS: readonly { move: Sema3DOneOff; label: string; ms: number }[] = [
  { move: 'appear', label: 'Appear', ms: 1100 },
  { move: 'wake', label: 'Wake', ms: 600 },
  { move: 'wave', label: 'Wave', ms: 1600 },
  { move: 'talk', label: 'Talk', ms: 400 },
  { move: 'nod', label: 'Nod', ms: 1000 },
  { move: 'curious', label: 'Curious', ms: 600 },
  { move: 'unsure', label: 'Unsure', ms: 1600 },
  { move: 'bounce', label: 'Bounce', ms: 900 },
  { move: 'celebrate', label: 'Celebrate', ms: 1600 },
  { move: 'spin', label: 'Spin', ms: 1900 },
  { move: 'flip', label: 'Flip', ms: 1900 },
  { move: 'twirl', label: 'Twirl', ms: 1900 },
  { move: 'leave', label: 'Leave', ms: 420 },
]

const SUBJECTS = [
  { id: 'math', label: 'Math' },
  { id: 'coding', label: 'Coding' },
  { id: 'science', label: 'Science' },
] as const

function detectTheme(): 'light' | 'dark' {
  if (typeof document === 'undefined') return 'light'
  return document.documentElement.getAttribute('data-theme') === 'dark' ? 'dark' : 'light'
}

function seconds(ms: number): string {
  return `${(ms / 1000).toFixed(1)} s`
}

/** The width of an element in CSS pixels, kept up to date. */
function useWidth<T extends HTMLElement>(): [React.RefObject<T | null>, number] {
  const ref = useRef<T | null>(null)
  const [width, setWidth] = useState(0)
  useLayoutEffect(() => {
    const el = ref.current
    if (!el) return
    setWidth(Math.round(el.getBoundingClientRect().width))
    if (typeof ResizeObserver === 'undefined') return
    const ro = new ResizeObserver(entries => {
      const w = entries[0]?.contentRect.width
      if (w) setWidth(Math.round(w))
    })
    ro.observe(el)
    return () => ro.disconnect()
  }, [])
  return [ref, width]
}

/** Where a point on screen is, seen from the middle of an element: -1 to 1 each way, a little past the edges allowed. */
function lookFrom(el: HTMLElement | null, clientX: number, clientY: number): { x: number; y: number } | null {
  if (!el) return null
  const r = el.getBoundingClientRect()
  const x = (clientX - (r.left + r.width / 2)) / (r.width / 2)
  const y = (clientY - (r.top + r.height * 0.45)) / (r.height / 2)
  const clamp = (v: number) => Math.max(-1, Math.min(1, v))
  return { x: clamp(x), y: clamp(y) }
}

export function DevSema3DPage({ colorMode, onChangeColorMode }: DevSema3DPageProps) {
  const [localTheme, setLocalTheme] = useState<'light' | 'dark'>(detectTheme)
  const [light, setLight] = useState<LightSide>('left')
  const activeTheme: 'light' | 'dark' =
    colorMode === 'dark' ? 'dark' : colorMode === 'light' ? 'light' : localTheme

  const changeTheme = (next: 'light' | 'dark') => {
    setLocalTheme(next)
    if (typeof document !== 'undefined') document.documentElement.setAttribute('data-theme', next)
    onChangeColorMode?.(next)
  }

  return (
    <section className="sx-sema3d-page" data-testid="page-dev-sema-3d" aria-label="Sema in 3D">
      <header className="sx-sema3d-top">
        <div>
          <h1 className="sx-sema3d-title">Sema in 3D</h1>
          <p className="sx-sema3d-lead">A trial. Sema greets you, moves on cue, and cheers when a course is done.</p>
        </div>
        <div className="sx-sema3d-top-controls">
          <CapsuleControl choices={THEME_CHOICES} value={activeTheme} onChange={changeTheme} ariaLabel="Theme" size="small" testId="sema3d-theme" />
          <CapsuleControl choices={LIGHT_CHOICES} value={light} onChange={setLight} ariaLabel="Light" size="small" testId="sema3d-light" />
        </div>
      </header>

      <MeetSema light={light} />
      <MovesBench light={light} />
      <FinishCourse light={light} />
    </section>
  )
}

type MeetStep = 'hello' | 'pick' | 'making' | 'ready'

/** An onboarding moment of our own: hello, pick what to learn (Sema looks and hops to it), then Sema makes a lesson. */
function MeetSema({ light }: { light: LightSide }) {
  const sema = useRef<Sema3DHandle | null>(null)
  const [stageRef, width] = useWidth<HTMLDivElement>()
  const cardsRef = useRef<HTMLDivElement | null>(null)
  const [step, setStep] = useState<MeetStep>('hello')
  const [picked, setPicked] = useState<string | null>(null)
  const [look, setLook] = useState<{ x: number; y: number } | null>(null)
  const [loop, setLoop] = useState<Sema3DLoop>('idle')
  const offset = useRef(0)
  const timers = useRef<number[]>([])
  const height = width < 520 ? 220 : 260
  const semaHeight = width < 520 ? 120 : 140

  const later = (ms: number, run: () => void) => {
    timers.current.push(window.setTimeout(run, ms))
  }
  useEffect(() => () => timers.current.forEach(id => window.clearTimeout(id)), [])

  const hopTo = (px: number) => {
    const dx = px - offset.current
    if (Math.abs(dx) < 4) return
    offset.current = px
    sema.current?.hop(dx)
  }

  const start = useCallback(() => {
    timers.current.forEach(id => window.clearTimeout(id))
    timers.current = []
    offset.current = 0
    setPicked(null)
    setLook(null)
    setLoop('idle')
    setStep('hello')
    sema.current?.reset()
    sema.current?.play('appear')
    later(1200, () => sema.current?.play('wave'))
  }, [])

  const started = useRef(false)
  useEffect(() => {
    if (width === 0 || started.current) return
    started.current = true
    start()
  }, [width, start])

  const pick = (id: string, el: HTMLElement) => {
    if (picked) return
    setPicked(id)
    const stage = stageRef.current
    if (stage) {
      const s = stage.getBoundingClientRect()
      const c = el.getBoundingClientRect()
      const target = c.left + c.width / 2 - (s.left + s.width / 2)
      // Stay well inside the stage, so Sema never leaves it on a phone.
      const limit = s.width / 2 - semaHeight * 0.45
      hopTo(Math.max(-limit, Math.min(limit, target)))
    }
    setLook({ x: 0, y: 1 })
    later(1250, () => sema.current?.play('nod'))
    later(2300, () => {
      setLook(null)
      hopTo(0)
      setStep('making')
      later(900, () => setLoop('think'))
      later(3300, () => {
        setLoop('idle')
        sema.current?.play('celebrate')
        setStep('ready')
      })
    })
  }

  const lookAtCard = (el: HTMLElement) => {
    if (picked) return
    const r = el.getBoundingClientRect()
    setLook(lookFrom(stageRef.current, r.left + r.width / 2, r.top + r.height / 2))
  }

  return (
    <Island className="sx-sema3d-island">
      <IslandHeader title="Meet Sema" subtitle="A first-day moment: Sema says hello, watches what you point at, and gets to work." />
      <div ref={stageRef} className="sx-sema3d-meet-stage" data-testid="sema3d-meet-stage">
        {width > 0 && (
          <Sema3D ref={sema} width={width} height={height} semaHeight={semaHeight} ground={0.1} loop={loop} lookAt={look} light={light} />
        )}
      </div>

      <div className="sx-sema3d-meet-copy" aria-live="polite">
        {step === 'hello' && (
          <>
            <p className="sx-sema3d-say">Hi, I'm Sema.</p>
            <p className="sx-sema3d-sub">I'll be with you in every lesson.</p>
            <Button variant="primary" onClick={() => setStep('pick')}>Continue</Button>
          </>
        )}
        {step === 'pick' && (
          <>
            <p className="sx-sema3d-say">What would you like to get better at?</p>
            <div ref={cardsRef} className="sx-sema3d-cards" onPointerLeave={() => !picked && setLook(null)}>
              {SUBJECTS.map(s => (
                <button
                  key={s.id}
                  type="button"
                  className={`sx-sema3d-card sx-pressable${picked === s.id ? ' is-picked' : ''}`}
                  onPointerEnter={e => lookAtCard(e.currentTarget)}
                  onFocus={e => lookAtCard(e.currentTarget)}
                  onClick={e => pick(s.id, e.currentTarget)}
                  aria-pressed={picked === s.id}
                  disabled={picked !== null && picked !== s.id}
                >
                  {s.label}
                </button>
              ))}
            </div>
          </>
        )}
        {step === 'making' && (
          <>
            <p className="sx-sema3d-say">Making your first lesson</p>
            <p className="sx-sema3d-sub">This takes a moment.</p>
          </>
        )}
        {step === 'ready' && (
          <>
            <p className="sx-sema3d-say">Ready when you are.</p>
            <Button variant="outline" onClick={start}>Start Over</Button>
          </>
        )}
      </div>
    </Island>
  )
}

/** Every move on its own, with how long it takes, plus the loops, hops and the pointer. */
function MovesBench({ light }: { light: LightSide }) {
  const sema = useRef<Sema3DHandle | null>(null)
  const [stageRef, width] = useWidth<HTMLDivElement>()
  const [loop, setLoop] = useState<Sema3DLoop>('idle')
  const [follow, setFollow] = useState(false)
  const [look, setLook] = useState<{ x: number; y: number } | null>(null)
  const offset = useRef(0)
  const height = width < 520 ? 240 : 300
  const semaHeight = width < 520 ? 130 : 170

  useEffect(() => {
    if (!follow) {
      setLook(null)
      return
    }
    const onMove = (e: PointerEvent) => setLook(lookFrom(stageRef.current, e.clientX, e.clientY))
    window.addEventListener('pointermove', onMove)
    return () => window.removeEventListener('pointermove', onMove)
  }, [follow, stageRef])

  const hop = (dir: -1 | 1) => {
    const step = Math.min(160, width / 2 - semaHeight * 0.5)
    const next = Math.max(-step, Math.min(step, offset.current + dir * step))
    const dx = next - offset.current
    if (Math.abs(dx) < 4) return
    offset.current = next
    sema.current?.hop(dx)
  }

  return (
    <Island className="sx-sema3d-island">
      <IslandHeader title="Moves" subtitle="Each move with how long it lasts. Sema goes back to the loop chosen below." />
      <div ref={stageRef} className="sx-sema3d-stage" data-testid="sema3d-moves-stage">
        {width > 0 && (
          <Sema3D ref={sema} width={width} height={height} semaHeight={semaHeight} ground={0.12} loop={loop} lookAt={look} light={light} />
        )}
      </div>
      <div className="sx-sema3d-controls">
        <div className="sx-sema3d-row">
          <CapsuleControl choices={LOOP_CHOICES} value={loop} onChange={setLoop} ariaLabel="Loop" size="small" testId="sema3d-loop" />
          <Button size="compact" variant={follow ? 'primary' : 'outline'} aria-pressed={follow} onClick={() => setFollow(f => !f)}>
            Follow the Pointer
          </Button>
        </div>
        <div className="sx-sema3d-row">
          {ONE_OFFS.map(m => (
            <Button key={m.move} size="compact" onClick={() => sema.current?.play(m.move)}>
              {m.label} <span className="sx-sema3d-ms">{seconds(m.ms)}</span>
            </Button>
          ))}
        </div>
        <div className="sx-sema3d-row">
          <Button size="compact" onClick={() => hop(-1)}>Hop Left</Button>
          <Button size="compact" onClick={() => hop(1)}>Hop Right</Button>
          <Button
            size="compact"
            variant="quiet"
            onClick={() => {
              offset.current = 0
              sema.current?.reset()
            }}
          >
            Back to the Middle
          </Button>
        </div>
      </div>
    </Island>
  )
}

const AXIS_CHOICES: readonly { axis: SemaTurnAxis | null; label: string }[] = [
  { axis: 'yaw', label: 'Spin' },
  { axis: 'pitch', label: 'Flip' },
  { axis: 'roll', label: 'Twirl' },
  { axis: null, label: 'Surprise Me' },
]

/** The lines appear at the launch; if that moment never comes, they appear anyway after this long. */
const REVEAL_SAFETY_MS = 3000
const COUNT_MS = 800
const COUNT_STEPS = 12
const LESSONS_DONE = 12

/** The finish of a course: a burst of light with Sema at its heart, then the words. */
function FinishCourse({ light }: { light: LightSide }) {
  const sema = useRef<Sema3DHandle | null>(null)
  const [stageRef, width] = useWidth<HTMLDivElement>()
  const [shown, setShown] = useState(false)
  const [landed, setLanded] = useState(false)
  const landedRef = useRef(false)
  const [count, setCount] = useState(0)
  const [run, setRun] = useState(0)
  const timers = useRef<number[]>([])
  const height = width < 520 ? 420 : 500
  const semaHeight = width < 520 ? 150 : 200

  const clear = () => {
    timers.current.forEach(id => window.clearTimeout(id))
    timers.current = []
  }
  useEffect(() => clear, [])

  const reveal = useCallback(() => setShown(true), [])
  const countUp = useCallback(() => {
    if (landedRef.current) return
    landedRef.current = true
    setLanded(true)
    for (let i = 1; i <= COUNT_STEPS; i++) {
      timers.current.push(window.setTimeout(() => setCount(Math.round((LESSONS_DONE * i) / COUNT_STEPS)), (COUNT_MS * i) / COUNT_STEPS))
    }
  }, [])

  const go = (axis: SemaTurnAxis | null) => {
    clear()
    setShown(false)
    setLanded(false)
    landedRef.current = false
    setCount(0)
    setRun(r => r + 1)
    sema.current?.finish(axis ?? undefined)
    timers.current.push(window.setTimeout(reveal, REVEAL_SAFETY_MS))
    timers.current.push(window.setTimeout(countUp, REVEAL_SAFETY_MS + 600))
  }

  const onCue = useCallback(
    (move: string, cue: string) => {
      if (move !== 'finish') return
      if (cue === 'reveal') reveal()
      if (cue === 'landed') countUp()
    },
    [reveal, countUp],
  )

  return (
    <Island className="sx-sema3d-island">
      <IslandHeader title="Finish a Course" subtitle="Sema charges up, launches into a turn and lands as the words arrive." />
      <div ref={stageRef} className="sx-sema3d-finish-stage" data-testid="sema3d-finish-stage">
        {width > 0 && (
          <Sema3D ref={sema} width={width} height={height} semaHeight={semaHeight} ground={0.2} light={light} onCue={onCue} />
        )}
        <div key={run} className={`sx-sema3d-finish-copy${shown ? ' is-shown' : ''}`} aria-live="polite">
          {run > 0 && (
            <>
              <p className="sx-sema3d-finish-title">Course Complete</p>
              <p className={`sx-sema3d-finish-sub${landed ? ' is-shown' : ''}`}>
                <span className="sx-sema3d-count">{count}</span> lessons done
              </p>
            </>
          )}
        </div>
      </div>
      <div className="sx-sema3d-row">
        {AXIS_CHOICES.map(c => (
          <Button key={c.label} size="compact" variant={c.axis === null ? 'primary' : 'outline'} onClick={() => go(c.axis)}>
            {c.label}
          </Button>
        ))}
      </div>
    </Island>
  )
}
