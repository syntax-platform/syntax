// Frameless pretend AI chat hosting SyntaxCourseAppCore (#/dev/ai-window).
// Drives the exact same `_meta.syntax` `CourseJobSnapshot` payload as `server/src/mcp.ts`.
import { useEffect, useMemo, useState } from 'react'
import { RotateCcw } from 'lucide-react'
import { aiChoice } from '../ai'
import { SyntaxCourseAppCore, clearWordEdits } from './AiWindow'
import { createMockCourseApp, type DemoScenario, type DemoSpeed } from './devMock'
import { PROTOTYPE_COURSE_ID } from './prototypeCourse'

const SCENARIOS: readonly { id: DemoScenario; label: string }[] = [
  { id: 'live', label: 'Live' },
  { id: 'ready', label: 'Ready' },
  { id: 'publish-prompt', label: 'Ask AI to Publish' },
  { id: 'stopped', label: 'Stopped' },
  { id: 'problem', label: 'Failed Check' },
  { id: 'disconnected', label: 'Disconnected' },
  { id: 'offline', label: 'Offline' },
]

const SPEEDS: readonly { id: DemoSpeed; label: string }[] = [
  { id: 'slow', label: '0.5x' },
  { id: 'normal', label: '1x' },
  { id: 'fast', label: '2x' },
]

const AIS: readonly { id: 'claude' | 'chatgpt' | 'gemini'; label: string }[] = [
  { id: 'claude', label: 'Claude' },
  { id: 'chatgpt', label: 'ChatGPT' },
  { id: 'gemini', label: 'Gemini' },
]

export interface AiWindowDevPageProps {
  initialScenario?: DemoScenario
  initialTheme?: 'light' | 'dark'
  onChangeTheme?: (theme: 'light' | 'dark') => void
}

export function AiWindowDevPage({ initialScenario = 'live', initialTheme, onChangeTheme }: AiWindowDevPageProps) {
  const [scenario, setScenario] = useState<DemoScenario>(initialScenario)
  const [speed, setSpeed] = useState<DemoSpeed>('normal')
  const [ai, setAi] = useState<'claude' | 'chatgpt' | 'gemini'>('claude')
  const [theme, setTheme] = useState<'light' | 'dark'>(
    () =>
      initialTheme ??
      (typeof document !== 'undefined' && document.documentElement.dataset.theme === 'dark' ? 'dark' : 'light'),
  )

  const [followUps, setFollowUps] = useState<Array<{ id: number; user: string; ai: string }>>([])

  const mock = useMemo(
    () =>
      createMockCourseApp({
        onOpenLink: url => {
          if (url.startsWith('#/')) window.location.hash = url
        },
        onSendMessage: text => {
          setFollowUps(prev => [
            ...prev.slice(-2),
            {
              id: Date.now(),
              user: text,
              ai: 'Got it. Updating that page right now.',
            },
          ])
        },
      }),
    [],
  )

  useEffect(() => {
    const frame = requestAnimationFrame(() => {
      mock.jumpTo(initialScenario, aiChoice('claude').label)
    })
    return () => {
      cancelAnimationFrame(frame)
      mock.dispose()
    }
  }, [mock, initialScenario])

  useEffect(() => {
    document.documentElement.dataset.theme = theme
    mock.setHostTheme(theme)
    onChangeTheme?.(theme)
  }, [theme, mock, onChangeTheme])

  const activeAi = aiChoice(ai)

  const handleStartOver = () => {
    clearWordEdits(PROTOTYPE_COURSE_ID)
    setScenario('live')
    mock.startLiveBuild(speed, activeAi.label)
  }

  const handleScenario = (next: DemoScenario) => {
    setScenario(next)
    mock.jumpTo(next, activeAi.label)
  }

  const handleSpeed = (next: DemoSpeed) => {
    setSpeed(next)
    mock.setSpeed(next)
  }

  const handleAi = (next: 'claude' | 'chatgpt' | 'gemini') => {
    setAi(next)
    mock.jumpTo(scenario, aiChoice(next).label)
  }

  return (
    <div className="sx-aiw-proto-page" data-testid="ai-window-prototype">
      <div className="sx-aiw-proto-shell">
        <p className="sx-aiw-proto-caption">
          Pretend chat with a pretend AI. Everything on the canvas uses Syntax&apos;s real lesson pages.
        </p>

        <div className="sx-aiw-chat">
          <div className="sx-aiw-bubble is-you">
            Make me a short course on the slope of a line, with an interactive graph and a few practice questions.
          </div>
          <div className="sx-aiw-bubble is-ai">
            <span className="sx-aiw-chat-avatar" aria-hidden="true">
              <img src={activeAi.mark} alt="" />
            </span>
            <span>Building Slope of a Line in Syntax. Click any page to try it while I work, or open Full Screen.</span>
          </div>

          <SyntaxCourseAppCore
            app={mock.app}
            onConfirmPublish={() => mock.publishNow()}
            onResume={() => handleScenario('live')}
            onDisconnect={() => handleScenario('disconnected')}
          />

          {followUps.map(turn => (
            <div key={turn.id} className="sx-aiw-followup">
              <div className="sx-aiw-bubble is-you">{turn.user}</div>
              <div className="sx-aiw-bubble is-ai">
                <span className="sx-aiw-chat-avatar" aria-hidden="true">
                  <img src={activeAi.mark} alt="" />
                </span>
                <span>{turn.ai}</span>
              </div>
            </div>
          ))}
        </div>

        <aside className="sx-aiw-dock" aria-label="Prototype Controls">
          <button type="button" className="sx-aiw-dock-btn is-on" onClick={handleStartOver} data-testid="proto-start-over">
            <span style={{ display: 'inline-flex', alignItems: 'center', gap: 4 }}>
              <RotateCcw size={11} aria-hidden="true" />
              Play Again
            </span>
          </button>

          <span className="sx-aiw-dock-sep" aria-hidden="true" />

          {SCENARIOS.map(item => (
            <button
              key={item.id}
              type="button"
              className={`sx-aiw-dock-btn${scenario === item.id ? ' is-on' : ''}`}
              onClick={() => handleScenario(item.id)}
              data-testid={`proto-state-${item.id}`}
            >
              {item.label}
            </button>
          ))}

          <span className="sx-aiw-dock-sep" aria-hidden="true" />

          {SPEEDS.map(item => (
            <button
              key={item.id}
              type="button"
              className={`sx-aiw-dock-btn${speed === item.id ? ' is-on' : ''}`}
              onClick={() => handleSpeed(item.id)}
            >
              {item.label}
            </button>
          ))}

          <span className="sx-aiw-dock-sep" aria-hidden="true" />

          {AIS.map(item => (
            <button
              key={item.id}
              type="button"
              className={`sx-aiw-dock-btn${ai === item.id ? ' is-on' : ''}`}
              onClick={() => handleAi(item.id)}
            >
              {item.label}
            </button>
          ))}

          <span className="sx-aiw-dock-sep" aria-hidden="true" />

          {(['light', 'dark'] as const).map(mode => (
            <button
              key={mode}
              type="button"
              className={`sx-aiw-dock-btn${theme === mode ? ' is-on' : ''}`}
              onClick={() => setTheme(mode)}
              data-testid={`proto-theme-${mode}`}
            >
              {mode === 'light' ? 'Light' : 'Dark'}
            </button>
          ))}
        </aside>
      </div>
    </div>
  )
}
