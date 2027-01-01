// The pretend chat at /dev/ai-window. The card runs in a frame of its own, as it does in Claude and ChatGPT, so it sees
// only the room a chat gives it. `?card=<scenario>` is the card alone; `&at=0.5` stops it half way through being written.
import { useEffect, useMemo, useRef, useState } from 'react'
import { CourseCard } from './CourseCard'
import { devHost, SCENARIOS, type Scenario } from './devHost'
import { FirstQuestions } from './questions/FirstQuestions'

type Theme = 'light' | 'dark'
const QUESTIONS = 'questions'
const WIDTHS = [['Desk', 700], ['Narrow', 440], ['Phone', 358], ['Small Phone', 300]] as const

export function AiWindowDevPage({ initialTheme = 'light', onChangeTheme }: { initialTheme?: Theme; onChangeTheme?: (theme: Theme) => void }) {
  const query = new URLSearchParams(window.location.search)
  const card = query.get('card') as Scenario | typeof QUESTIONS | null
  const theme = query.get('theme') === 'dark' ? 'dark' : 'light'
  if (card === QUESTIONS) return <QuestionsAlone theme={theme} />
  return card ? <CardAlone scenario={card} theme={theme} still={query.has('at') ? Number(query.get('at')) : undefined} />
    : <PretendChat initialTheme={initialTheme} onChangeTheme={onChangeTheme} />
}

function useTheme(theme: Theme) {
  useEffect(() => {
    document.documentElement.dataset.theme = theme
    document.documentElement.style.colorScheme = theme
  }, [theme])
}

function QuestionsAlone({ theme }: { theme: Theme }) {
  const [heard, setHeard] = useState('')
  useTheme(theme)
  return (
    <div data-card-alone>
      <FirstQuestions questions={{ topic: 'Photosynthesis', asks: ['experience', 'length'] }} send={async ({ said }) => { setHeard(said); return true }} />
      {heard ? <p style={{ margin: 0, padding: 12, fontSize: 13 }}>The chat hears: {heard}</p> : null}
    </div>
  )
}

function CardAlone({ scenario, theme, still }: { scenario: Scenario; theme: Theme; still?: number }) {
  const [heard, setHeard] = useState('')
  const host = useMemo(() => devHost(scenario, { say: setHeard, still }), [scenario, still])
  useTheme(theme)
  useEffect(() => host.start(), [host])
  return (
    <div data-card-alone>
      <CourseCard app={host.app} />
      {heard ? <p style={{ margin: 0, padding: 12, fontSize: 13 }}>The chat hears: {heard}</p> : null}
    </div>
  )
}

function PretendChat({ initialTheme, onChangeTheme }: { initialTheme: Theme; onChangeTheme?: (theme: Theme) => void }) {
  const [scenario, setScenario] = useState<Scenario | typeof QUESTIONS>(QUESTIONS)
  const [width, setWidth] = useState<number>(WIDTHS[0][1])
  const [theme, setTheme] = useState(initialTheme)
  const [turn, setTurn] = useState(0)
  const frame = useRef<HTMLIFrameElement>(null)
  // A chat makes its frame as tall as the card.
  const fit = () => {
    const card = frame.current?.contentDocument?.querySelector<HTMLElement>('[data-card-alone]')
    if (!card) return void setTimeout(fit, 100)
    new ResizeObserver(() => { if (frame.current) frame.current.style.height = `${card.offsetHeight}px` }).observe(card)
  }
  return (
    <main style={{ maxWidth: 860, margin: '0 auto', padding: 24, display: 'grid', gap: 20 }}>
      <h1 style={{ margin: 0, fontSize: 22 }}>The Cards in a Chat</h1>
      <div style={{ display: 'flex', flexWrap: 'wrap', gap: 12 }}>
        <label>Moment <select value={scenario} onChange={event => { setScenario(event.target.value as Scenario); setTurn(turn + 1) }}><option value={QUESTIONS}>First Questions</option>{SCENARIOS.map(([id, name]) => <option key={id} value={id}>{name}</option>)}</select></label>
        <label>Width <select value={width} onChange={event => setWidth(Number(event.target.value))}>{WIDTHS.map(([name, size]) => <option key={name} value={size}>{name}, {size}</option>)}</select></label>
        <label>Theme <select value={theme} onChange={event => { const next = event.target.value as Theme; setTheme(next); onChangeTheme?.(next) }}><option value="light">Light</option><option value="dark">Dark</option></select></label>
        <button type="button" onClick={() => setTurn(turn + 1)}>Again</button>
      </div>
      <iframe key={`${turn}-${theme}`} ref={frame} title="Card" onLoad={fit} src={`/dev/ai-window?card=${scenario}&theme=${theme}`} style={{ width, maxWidth: '100%', height: 300, border: 0, colorScheme: theme }} />
    </main>
  )
}
